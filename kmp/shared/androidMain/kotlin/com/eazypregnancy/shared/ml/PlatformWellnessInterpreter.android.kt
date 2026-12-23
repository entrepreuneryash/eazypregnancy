package com.eazypregnancy.shared.ml

/**
 * Android adapter stub for hardware-accelerated on-device inference via
 * TensorFlow Lite (`org.tensorflow:tensorflow-lite`).
 * Bundle `wellness_classifier_int8.tflite` under `androidApp/src/main/assets/`
 * and load it into `Interpreter` with NNAPI/XNNPACK enabled. Returning `null`
 * seamlessly uses the pure-Kotlin 12-dim quantized softmax head in commonMain.
 */
actual class PlatformWellnessInterpreter actual constructor() {
    actual fun runLogits(features: FloatArray): FloatArray? {
        // TODO: Plug in `interpreter.run(features, output)` once `.tflite` asset is bundled.
        return null
    }
}
