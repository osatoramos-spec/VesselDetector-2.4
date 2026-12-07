package br.edu.vesseldetector;

import android.graphics.Bitmap;
import org.opencv.android.OpenCVLoader;
import org.opencv.android.Utils;
import org.opencv.core.Mat;
import org.opencv.core.Size;
import org.opencv.imgproc.CLAHE;
import org.opencv.imgproc.Imgproc;
import java.io.*;
import java.nio.*;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Arrays;
import org.tensorflow.lite.DataType;
import org.tensorflow.lite.Interpreter;
import org.tensorflow.lite.Tensor;

public final class Segmenter implements Closeable {
    private final Interpreter interpreter;
    private final String fingerprint;
    private static final int SIZE = SemanticGrid.SIZE;
    private static final int AREA = SIZE * SIZE;
    private final ByteBuffer input = buffer(AREA);
    private final ByteBuffer output = buffer(3 * AREA);
    private final byte[] intensities = new byte[AREA];
    private final int[] pixels = new int[AREA];
    private final CLAHE contrast;

    private static ByteBuffer buffer(int samples) {
        return ByteBuffer.allocateDirect(samples * Float.BYTES).order(ByteOrder.nativeOrder());
    }

    public Segmenter(File model) throws IOException {
        if (!OpenCVLoader.initLocal()) throw new IOException("Pré-processamento indisponível.");
        contrast = Imgproc.createCLAHE(2.0, new Size(8, 8));
        fingerprint = sha256(model);
        interpreter = new Interpreter(model, new Interpreter.Options().setNumThreads(2));
        try {
            interpreter.allocateTensors();
            if (interpreter.getInputTensorCount() != 1 || interpreter.getOutputTensorCount() != 1)
                throw new IllegalArgumentException("Esperado um tensor de entrada e uma saída semântica.");
            check(interpreter.getInputTensor(0), "Entrada", 1);
            check(interpreter.getOutputTensor(0), "Saída", 3);
        } catch (RuntimeException e) { interpreter.close(); throw e; }
    }

    private static void check(Tensor tensor, String name, int channels) {
        if (tensor.dataType() != DataType.FLOAT32 || !Arrays.equals(tensor.shape(), new int[]{1,SIZE,SIZE,channels}))
            throw new IllegalArgumentException(name + " recebida: " + tensor.dataType() + " " +
                    Arrays.toString(tensor.shape()) + ". Esperado FLOAT32 [1,320,320," + channels + "].");
    }

    public int[] predict(Bitmap source, File destination) throws IOException {
        Mat rgba = new Mat(), gray = new Mat(), filtered = new Mat();
        Mat enhanced = new Mat(), resized = new Mat();
        try {
            Utils.bitmapToMat(source, rgba);
            Imgproc.cvtColor(rgba, gray, Imgproc.COLOR_RGBA2GRAY);
            Imgproc.bilateralFilter(gray, filtered, 5, 35, 35);
            contrast.apply(filtered, enhanced);
            Imgproc.resize(enhanced, resized, new Size(SIZE, SIZE), 0, 0, Imgproc.INTER_LINEAR);
            resized.get(0, 0, intensities);
        } finally {
            rgba.release(); gray.release(); filtered.release(); enhanced.release(); resized.release();
        }
        input.clear();
        for (byte value : intensities) input.putFloat((value & 255) / 255f);
        input.rewind();
        output.clear();
        interpreter.run(input, output);
        output.rewind();
        int[] counts = SemanticGrid.decode(output.asFloatBuffer(), pixels);
        Bitmap mask = Bitmap.createBitmap(pixels, SIZE, SIZE, Bitmap.Config.ARGB_8888);
        try (OutputStream stream = new FileOutputStream(destination)) {
            if (!mask.compress(Bitmap.CompressFormat.PNG, 100, stream)) throw new IOException("Falha ao gravar máscara.");
        } finally { mask.recycle(); }
        return counts;
    }

    public String getFingerprint() { return fingerprint; }

    private static String sha256(File file) throws IOException {
        MessageDigest digest;
        try { digest = MessageDigest.getInstance("SHA-256"); }
        catch (NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
        byte[] buf = new byte[65536];
        try (InputStream stream = new BufferedInputStream(new FileInputStream(file))) {
            int n;
            while ((n = stream.read(buf)) != -1) digest.update(buf,0,n);
        }
        StringBuilder hex = new StringBuilder();
        for (byte value : digest.digest()) hex.append(String.format(java.util.Locale.ROOT,"%02x",value));
        return hex.toString();
    }

    @Override public void close() { contrast.collectGarbage(); contrast.clear(); interpreter.close(); }
}
