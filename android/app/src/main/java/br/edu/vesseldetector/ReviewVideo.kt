package br.edu.vesseldetector

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Rect
import org.jcodec.api.android.AndroidSequenceEncoder
import org.jcodec.common.io.NIOUtils
import org.jcodec.common.model.Rational
import org.json.JSONObject
import java.io.File
import kotlin.math.roundToInt

/** Encode one presentation frame per reviewed sample. Acquisition timestamps stay in the manifest. */
internal fun createPreview(study: JSONObject, directory: File, masked: Boolean): File {
    val frames = study.getJSONArray("frames")
    val first = frames.getJSONObject(0)
    val scale = minOf(1.0, 640.0 / maxOf(first.getInt("width"), first.getInt("height")))
    fun even(key: String) = 2 * maxOf(1, (first.getInt(key) * scale / 2).roundToInt())
    val image = Bitmap.createBitmap(even("width"), even("height"), Bitmap.Config.ARGB_8888)
    val target = Rect(0, 0, image.width, image.height)
    val canvas = Canvas(image)
    val sampling = Paint(Paint.FILTER_BITMAP_FLAG)
    val file = File.createTempFile(if (masked) "review-mask-" else "review-", ".mp4", directory)
    try {
        NIOUtils.writableChannel(file).use { channel ->
            val encoder = AndroidSequenceEncoder(channel, Rational.R(25, 1))
            for (index in 0 until frames.length()) {
                val row = frames.getJSONObject(index)
                fun draw(key: String, paint: Paint?) {
                    val bitmap = BitmapFactory.decodeFile(row.getString(key)) ?: error("Imagem de revisão indisponível.")
                    try { canvas.drawBitmap(bitmap, null, target, paint) } finally { bitmap.recycle() }
                }
                draw("path", sampling)
                if (masked) draw("mask", null)
                encoder.encodeImage(image)
            }
            encoder.finish()
        }
        return file
    } catch (e: Exception) {
        file.delete()
        throw e
    } finally { image.recycle() }
}
