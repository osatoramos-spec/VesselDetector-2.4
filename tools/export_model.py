"""Use no Colab após restaurar os melhores pesos em model."""
from pathlib import Path
import tensorflow as tf

def export_model(model, output="modelo.tflite"):
    content = tf.lite.TFLiteConverter.from_keras_model(model).convert()
    runner = tf.lite.Interpreter(model_content=content)
    runner.allocate_tensors()
    for tensors, channels in [(runner.get_input_details(), 1), (runner.get_output_details(), 3)]:
        if (len(tensors) != 1 or tuple(tensors[0]["shape"]) != (1, 320, 320, channels)
                or tensors[0]["dtype"] != tf.float32.as_numpy_dtype):
            raise ValueError("Formato incompatível com o aplicativo.")
    Path(output).write_bytes(content)
