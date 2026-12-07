"""Compare a previsão do modelo treinado com a versão móvel em um quadro."""
import cv2
import numpy as np
import tensorflow as tf

def compare_models(model, mobile_path, image_path):
    image = cv2.imread(str(image_path))
    if image is None:
        raise ValueError("Imagem indisponível.")
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    filtered = cv2.bilateralFilter(gray, 5, 35, 35)
    enhanced = cv2.createCLAHE(2.0, (8, 8)).apply(filtered)
    data = cv2.resize(enhanced, (320, 320)).astype(np.float32)[None, :, :, None] / 255
    runner = tf.lite.Interpreter(model_path=str(mobile_path))
    runner.allocate_tensors()
    runner.set_tensor(runner.get_input_details()[0]["index"], data)
    runner.invoke()
    mobile = runner.get_tensor(runner.get_output_details()[0]["index"])
    reference = np.asarray(model(data, training=False))
    return {"erro_absoluto_medio": float(np.abs(reference - mobile).mean()),
            "concordancia_pixels": float(np.mean(reference.argmax(-1) == mobile.argmax(-1)))}
