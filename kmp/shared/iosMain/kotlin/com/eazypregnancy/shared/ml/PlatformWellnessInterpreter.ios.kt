package com.eazypregnancy.shared.ml

/**
 * iOS adapter stub for hardware-accelerated on-device inference via Core ML.
 * Bundle `WellnessClassifier.mlmodelc` in the Xcode target and invoke prediction
 * with the 12-dim `MLMultiArray` input vector. Returning `null` falls back to
 * the identical pure-Kotlin softmax head in commonMain so behavior matches Android.
 */
actual class PlatformWellnessInterpreter actual constructor() {
    actual fun runLogits(features: FloatArray): FloatArray? {
        // TODO: Plug in Core ML `WellnessClassifier().prediction(...)` when `.mlmodelc` is added.
        return null
    }
}
