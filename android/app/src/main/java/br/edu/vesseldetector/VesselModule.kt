package br.edu.vesseldetector

import android.app.Activity
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.media.MediaExtractor
import android.media.MediaFormat
import android.media.MediaMetadataRetriever
import android.net.Uri
import com.chaquo.python.Python
import com.chaquo.python.android.AndroidPlatform
import com.facebook.react.bridge.*
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.UUID
import java.util.concurrent.Executors
import kotlin.math.roundToInt

class VesselModule(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {
    private val worker = Executors.newSingleThreadExecutor()
    private val model get() = File(ctx.filesDir, "modelo-320-cinza.tflite")
    private val root get() = File(ctx.cacheDir, "vascular").apply { mkdirs() }
    private var study: JSONObject? = null
    private var pending: Promise? = null
    private var analyzed: JSONObject? = null
    private var binaryExport: ((Uri) -> Unit)? = null
    private val openCode = 4671
    private val saveCode = 4672
    private val listener = object : BaseActivityEventListener() {
        override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
            if (requestCode != openCode && requestCode != saveCode) return
            val p = pending ?: return
            pending = null
            val binary = binaryExport
            binaryExport = null
            val uri = data?.data
            if (resultCode != Activity.RESULT_OK || uri == null) { p.resolve(null); return }
            run(p) {
                if (binary != null) binary(uri)
                uri.toString()
            }
        }
    }
    init { ctx.addActivityEventListener(listener) }
    override fun getName() = "VesselEngine"
    private fun run(p: Promise, task: () -> Any?) {
        worker.execute { try { p.resolve(task()) } catch (e: Exception) { p.reject("VESSEL", e.message, e) } }
    }
    private fun picker(intent: Intent, code: Int, p: Promise, binary: ((Uri) -> Unit)? = null) {
        UiThreadUtil.runOnUiThread {
            if (pending != null) { p.reject("BUSY", "Seletor já aberto."); return@runOnUiThread }
            try {
                val activity = currentActivity ?: error("Tela indisponível.")
                pending = p
                binaryExport = binary
                activity.startActivityForResult(intent.addCategory(Intent.CATEGORY_OPENABLE), code)
            } catch (e: Exception) { pending = null; binaryExport = null; p.reject("PICK", e) }
        }
    }
    @ReactMethod fun pick(p: Promise) = picker(Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*"), openCode, p)
    @ReactMethod fun saveDicom(id: String, rest: Int, pressed: Int, p: Promise) {
        val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).setType("application/dicom")
            .putExtra(Intent.EXTRA_TITLE,"vascular-$id.dcm")
        picker(intent,saveCode,p) { uri ->
            val result = analyzed ?: error("Segmente o exame antes de exportar.")
            require(result.getString("id") == id) { "O exame em revisão mudou." }
            val temp = File.createTempFile("vascular-", ".dcm", ctx.cacheDir)
            try {
                if (!Python.isStarted()) Python.start(AndroidPlatform(ctx))
                exportOverlay(result,temp,rest,pressed)
                val stream = ctx.contentResolver.openOutputStream(uri,"wt") ?: error("Destino indisponível.")
                stream.use { dest -> temp.inputStream().use { it.copyTo(dest) } }
            } finally { temp.delete() }
        }
    }
    @ReactMethod fun hasModel(p: Promise) = run(p) { model.exists() }
    private fun copy(uri: String, file: File, maxMB: Int) {
        val input = ctx.contentResolver.openInputStream(Uri.parse(uri)) ?: error("Arquivo indisponível.")
        input.use { stream -> file.outputStream().use { out ->
            var count = 0L
            val buf = ByteArray(65536)
            while (true) {
                val n = stream.read(buf)
                if (n < 0) break
                count += n
                require(count <= maxMB * 1048576L) { "Limite de importação: $maxMB MB." }
                out.write(buf, 0, n)
            }
        } }
    }
    @ReactMethod fun installModel(uri: String, p: Promise) = run(p) {
        val temp = File.createTempFile("model-", ".tflite", ctx.filesDir)
        try {
            copy(uri, temp, 256)
            Segmenter(temp).use { }
            android.system.Os.rename(temp.path, model.path)
            true
        } finally { temp.delete() }
    }
    // Presentation order may differ from encoded sample order for videos with B frames.
    private fun videoTimes(uri: String, count: Int): List<Long> {
        if (count > 100000) return emptyList()
        val extractor = MediaExtractor()
        return try {
            extractor.setDataSource(ctx, Uri.parse(uri), null)
            val track = (0 until extractor.trackCount).firstOrNull {
                extractor.getTrackFormat(it).getString(MediaFormat.KEY_MIME)?.startsWith("video/") == true
            } ?: return emptyList()
            extractor.selectTrack(track)
            val pts = ArrayList<Long>(count)
            while (extractor.sampleTime >= 0 && pts.size <= count) {
                pts.add(extractor.sampleTime)
                if (!extractor.advance()) break
            }
            if (pts.size != count) emptyList() else pts.sorted()
        } catch (_: Exception) { emptyList() }
        finally { extractor.release() }
    }
    private fun video(uri: String, dir: File): JSONObject {
        val reader = MediaMetadataRetriever()
        try {
            reader.setDataSource(ctx, Uri.parse(uri))
            val n = reader.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_FRAME_COUNT)?.toIntOrNull() ?: error("Contagem de quadros indisponível.")
            require(n > 0)
            val frames = JSONArray()
            val times = videoTimes(uri,n)
            val count = minOf(n,160)
            for (j in 0 until count) {
                val i = if (count == 1) 0 else (j.toDouble()*(n-1)/(count-1)).roundToInt()
                val bitmap = reader.getFrameAtIndex(i) ?: error("Falha ao ler quadro $i.")
                val path = File(dir, "source-$i.jpg")
                try {
                    val scale = minOf(1.0, 1024.0/maxOf(bitmap.width, bitmap.height))
                    val small = Bitmap.createScaledBitmap(bitmap, maxOf(1,(bitmap.width*scale).roundToInt()), maxOf(1,(bitmap.height*scale).roundToInt()), true)
                    try { path.outputStream().use { check(small.compress(Bitmap.CompressFormat.JPEG, 96, it)) } }
                    finally { if (small !== bitmap) small.recycle() }
                    val ms = times.getOrNull(i)?.let { (it-times.first())/1000.0 }
                    frames.put(JSONObject().put("index",i).put("path",path.path).put("ms",ms ?: JSONObject.NULL).put("width",bitmap.width).put("height",bitmap.height))
                } finally { bitmap.recycle() }
            }
            return JSONObject().put("frames",frames).put("total",n)
        } finally { reader.release() }
    }
    @ReactMethod fun openStudy(uri: String, kind: String, p: Promise) = run(p) {
        val id = UUID.randomUUID().toString()
        val dir = File(root,id).apply { mkdirs() }
        try {
            val manifest = if (kind == "DICOM") {
                val src = File(dir,"input.dcm")
                try {
                    copy(uri,src,64)
                    if (!Python.isStarted()) Python.start(AndroidPlatform(ctx))
                    JSONObject(Python.getInstance().getModule("dicom_frames").callAttr("extract",src.path,dir.path).toString())
                } finally { src.delete() }
            } else video(uri,dir)
            manifest.put("id",id).put("kind",kind)
            manifest.put("preview", createPreview(manifest, dir, false).path)
            val json = manifest.toString()
            analyzed = null
            study = manifest
            root.listFiles()?.filter { it != dir }?.forEach { it.deleteRecursively() }
            json
        } catch (e: Exception) { dir.deleteRecursively(); throw e }
    }
    @ReactMethod fun analyze(id: String, p: Promise) = run(p) {
        val original = study ?: error("Importe um exame.")
        require(original.getString("id") == id)
        require(model.exists()) { "Importe um modelo compatível." }
        val result = JSONObject(original.toString())
        val frames = result.getJSONArray("frames")
        Segmenter(model).use { segmenter ->
            result.put("model",segmenter.fingerprint)
            for (j in 0 until frames.length()) {
                val row = frames.getJSONObject(j)
                val src = File(row.getString("path"))
                val options = BitmapFactory.Options().apply { inJustDecodeBounds = true }
                BitmapFactory.decodeFile(src.path,options)
                require(options.outWidth > 0 && options.outHeight > 0 && options.outWidth.toLong()*options.outHeight <= 16777216L) { "Imagem inválida ou muito grande." }
                val bitmap = BitmapFactory.decodeFile(src.path) ?: error("Falha ao decodificar quadro.")
                val mask = File(src.parentFile,"mask-${segmenter.fingerprint.take(16)}-$j.png")
                try {
                    val counts = segmenter.predict(bitmap,mask)
                    row.put("artery",counts[1]).put("vein",counts[2]).put("background",counts[0]).put("mask",mask.path)
                } finally { bitmap.recycle() }
            }
        }
        result.put("maskedPreview", createPreview(result, File(root, id), true).path)
        analyzed = result
        result.toString()
    }
}
