package br.edu.vesseldetector;

import java.nio.FloatBuffer;
import java.util.Arrays;

public class SemanticGridTest {
    public static void main(String[] args) {
        int[] pixels = new int[4];
        FloatBuffer scores = FloatBuffer.wrap(new float[]{1,0,0, 0,2,0, 0,0,3, 1,1,0});
        if (!Arrays.equals(SemanticGrid.decode(scores, pixels), new int[]{2,1,1})
                || !Arrays.equals(pixels, new int[]{0,0xBBF59753,0xBB36B6F4,0}))
            throw new AssertionError("Mapeamento das classes");
        try {
            SemanticGrid.decode(FloatBuffer.wrap(new float[]{Float.NaN,0,0}), new int[1]);
            throw new AssertionError("Saída inválida aceita");
        } catch (IllegalArgumentException expected) { }
    }
}
