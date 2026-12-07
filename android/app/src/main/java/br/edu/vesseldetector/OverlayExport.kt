package br.edu.vesseldetector

import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Rect
import com.chaquo.python.Python
import org.json.JSONObject
import java.io.File

internal fun exportOverlay(study: JSONObject, output: File, rest: Int, pressed: Int) {
    val frames = study.getJSONArray("frames")
    val raw = File.createTempFile("overlay-", ".rgb", output.parentFile)
    var width = 0
    var height = 0
    try {
        raw.outputStream().buffered().use { stream ->
            for (i in 0 until frames.length()) {
                val frame = frames.getJSONObject(i)
                val options = BitmapFactory.Options().apply { inMutable = true }
                val bitmap = BitmapFactory.decodeFile(frame.getString("path"), options) ?: error("Quadro indisponível.")
                try {
                    if (i == 0) { width = bitmap.width; height = bitmap.height }
                    require(width == bitmap.width && height == bitmap.height) { "Dimensões variáveis entre quadros." }
                    require(3L * width * height * frames.length() < 0xfffffffeL) { "Exame excede o limite de pixels do DICOM." }
                    val mask = BitmapFactory.decodeFile(frame.getString("mask")) ?: error("Máscara indisponível.")
                    try {
                        Canvas(bitmap).drawBitmap(mask, null, Rect(0,0,width,height), Paint())
                    } finally { mask.recycle() }
                    val pixels = IntArray(width)
                    val rgb = ByteArray(width*3)
                    for (y in 0 until height) {
                        bitmap.getPixels(pixels,0,width,0,y,width,1)
                        for (x in pixels.indices) {
                            val p = pixels[x]
                            rgb[3*x] = (p ushr 16).toByte()
                            rgb[3*x+1] = (p ushr 8).toByte()
                            rgb[3*x+2] = p.toByte()
                        }
                        stream.write(rgb)
                    }
                } finally { bitmap.recycle() }
            }
        }
        Python.getInstance().getModule("derived_dicom").callAttr("write",output.path,raw.path,study.toString(),width,height,rest,pressed)
    } finally { raw.delete() }
}
