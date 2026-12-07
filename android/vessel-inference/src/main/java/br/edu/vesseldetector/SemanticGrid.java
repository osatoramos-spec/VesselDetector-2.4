package br.edu.vesseldetector;

import java.nio.FloatBuffer;

final class SemanticGrid {
    static final int SIZE = 320;
    private static final int[] COLORS = {0, 0xBBF59753, 0xBB36B6F4};

    static int[] decode(FloatBuffer scores, int[] pixels) {
        int[] counts = new int[3];
        for (int i = 0; i < pixels.length; i++) {
            float best = Float.NEGATIVE_INFINITY;
            int label = 0;
            for (int channel = 0; channel < 3; channel++) {
                float score = scores.get();
                if (!Float.isFinite(score)) throw new IllegalArgumentException("Saída do modelo inválida.");
                if (score > best) {
                    best = score;
                    label = channel;
                }
            }
            counts[label]++;
            pixels[i] = COLORS[label];
        }
        return counts;
    }
}
