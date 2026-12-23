package com.eazypregnancy.shared.ml

import kotlin.math.exp
import kotlin.math.sqrt

/**
 * Shared Compose Multiplatform on-device wellness engine.
 * Runs strictly on-device with zero network calls so sensitive maternal
 * check-ins never leave the user's phone.
 *
 * Platform adapters supply hardware-accelerated inference:
 *  - Android (`androidMain`): TensorFlow Lite Interpreter (`wellness_classifier_int8.tflite`)
 *  - iOS (`iosMain`): Core ML (`WellnessClassifier.mlmodelc`)
 *  - Fallback: Exact 12-dim quantized linear softmax head below (matches the web preview).
 */

enum class Stage { TTC, PREGNANT, POSTPARTUM }

enum class WellnessClass(val label: String) {
    REST_RECOVERY("Rest & recovery"),
    DIGESTIVE_EASE("Digestive comfort"),
    CALM_GROUNDING("Calm & grounding"),
    HYDRATION_NUDGE("Hydration support"),
    STEADY_RHYTHM("Steady rhythm"),
}

data class DailyCheckInInput(
    val stage: Stage,
    val mood: String,
    val hydrationGlasses: Int,
    val sleepHours: Float,
    val signals: Set<String>,
    val focuses: Set<String>,
)

data class WellnessClassProbability(
    val wellnessClass: WellnessClass,
    val probability: Float,
)

data class OnDeviceInsightResult(
    val primary: WellnessClass,
    val probabilities: List<WellnessClassProbability>,
    val headline: String,
    val guidance: String,
    val isLocalOnly: Boolean = true,
)

expect class PlatformWellnessInterpreter() {
    /** Returns 5 softmax logits for the normalized 12-dim feature vector, or null to use pure Kotlin fallback. */
    fun runLogits(features: FloatArray): FloatArray?
}

class OnDeviceWellnessEngine(
    private val interpreter: PlatformWellnessInterpreter = PlatformWellnessInterpreter(),
) {
    private val weights: Map<WellnessClass, FloatArray> = mapOf(
        WellnessClass.REST_RECOVERY to floatArrayOf(0.1f, 0.2f, 0.55f, 0.1f, 2.35f, 0.45f, 0.2f, 0.65f, 0.1f, 0.2f, 0.9f, -0.4f),
        WellnessClass.DIGESTIVE_EASE to floatArrayOf(0.05f, 0.35f, 0.05f, 2.85f, 0.15f, 0.1f, 0.45f, 0.05f, 0.55f, 0.0f, 0.0f, -0.35f),
        WellnessClass.CALM_GROUNDING to floatArrayOf(0.35f, 0.15f, 0.3f, 0.0f, 0.3f, 2.6f, 0.05f, 0.1f, 0.0f, 0.9f, 0.25f, -0.3f),
        WellnessClass.HYDRATION_NUDGE to floatArrayOf(0.1f, 0.25f, 0.25f, 0.3f, 0.2f, 0.0f, 2.55f, 0.25f, 0.15f, 0.0f, 0.2f, -0.35f),
        WellnessClass.STEADY_RHYTHM to floatArrayOf(0.25f, 0.25f, 0.2f, -0.6f, -0.7f, -0.6f, -0.5f, 0.1f, 0.55f, 0.4f, 0.2f, 2.1f),
    )

    private val biases: Map<WellnessClass, Float> = mapOf(
        WellnessClass.REST_RECOVERY to -0.2f,
        WellnessClass.DIGESTIVE_EASE to -0.35f,
        WellnessClass.CALM_GROUNDING to -0.25f,
        WellnessClass.HYDRATION_NUDGE to -0.3f,
        WellnessClass.STEADY_RHYTHM to 0.45f,
    )

    fun encodeFeatures(input: DailyCheckInInput): FloatArray {
        val sig = input.signals.map { it.lowercase() }
        val foc = input.focuses.map { it.lowercase() }
        fun hasSig(vararg terms: String) = sig.any { s -> terms.any { s.contains(it) } }
        fun hasFoc(vararg terms: String) = foc.any { f -> terms.any { f.contains(it) } }

        val digestive = if (hasSig("nausea", "acidity", "bloating")) 1f else 0f
        val fatigue = maxOf(
            ((7.0f - input.sleepHours) / 3.0f).coerceIn(0f, 1f),
            if (input.mood == "tired") 0.9f else 0f,
            if (hasSig("tired", "fatigue")) 0.85f else 0f,
        )
        val stress = maxOf(
            if (input.mood == "unsteady") 0.95f else 0f,
            if (hasSig("anxious", "overwhelmed")) 0.9f else 0f,
            if (hasFoc("calm", "stress", "emotional")) 0.35f else 0f,
        )
        val hydrationNeed = ((7 - input.hydrationGlasses) / 5f).coerceIn(0f, 1f)
        val movementPain = maxOf(
            if (hasSig("backache", "soreness", "cramp", "swelling")) 0.85f else 0f,
            if (hasFoc("yoga", "core", "recovery")) 0.55f else 0f,
        )
        val nutrition = if (hasFoc("diet", "nutrition", "pcos", "pcod")) 0.85f else digestive * 0.4f
        val mindfulness = maxOf(if (hasFoc("garbh", "calm", "stress")) 0.85f else 0f, stress * 0.4f)
        val recovery = if (input.stage == Stage.POSTPARTUM) 0.7f else 0f
        val baseline = (1f - minOf(1f, (digestive + fatigue + stress + hydrationNeed) * 0.45f)).coerceAtLeast(0.15f)

        return floatArrayOf(
            if (input.stage == Stage.TTC) 1f else 0f,
            if (input.stage == Stage.PREGNANT) 1f else 0f,
            if (input.stage == Stage.POSTPARTUM) 1f else 0f,
            digestive,
            fatigue,
            stress,
            hydrationNeed,
            movementPain,
            nutrition,
            mindfulness,
            recovery,
            baseline,
        )
    }

    fun analyze(input: DailyCheckInInput): OnDeviceInsightResult {
        val x = encodeFeatures(input)
        val classes = WellnessClass.entries
        val logits = interpreter.runLogits(x) ?: FloatArray(classes.size) { idx ->
            val cls = classes[idx]
            val w = weights.getValue(cls)
            val b = biases.getValue(cls)
            var sum = b
            for (i in x.indices) sum += x[i] * w[i]
            sum
        }

        val maxLogit = logits.maxOrNull() ?: 0f
        val exps = logits.map { exp((it - maxLogit).toDouble()).toFloat() }
        val denom = exps.sum().takeIf { it > 0f } ?: 1f

        val probs = classes.mapIndexed { idx, cls ->
            WellnessClassProbability(cls, exps[idx] / denom)
        }.sortedByDescending { it.probability }

        val top = probs.first().wellnessClass
        val (headline, guidance) = when (top) {
            WellnessClass.REST_RECOVERY ->
                "Treat today as a gentle recovery day." to
                    "Lower rest showed up in your check-in. Favour warm home meals and a short seated break."
            WellnessClass.DIGESTIVE_EASE ->
                "Small, warm, mildly spiced meals suit today." to
                    "Gentle portions and staying upright after evening meals often feel kinder."
            WellnessClass.CALM_GROUNDING ->
                "Shrink today's list to the calm essentials." to
                    "Three minutes of long exhales away from advice feeds can quiet the day."
            WellnessClass.HYDRATION_NUDGE ->
                "A small hydration nudge for the afternoon." to
                    "Pair one glass of plain or coconut water with every snack to catch up easily."
            WellnessClass.STEADY_RHYTHM ->
                "Steady, gentle pacing suits today." to
                    "Signals look balanced. Keep meals regular and protect one quiet screen-free pause."
        }

        // General wellness guidance only — never medical diagnosis or outcome claims.
        return OnDeviceInsightResult(top, probs, headline, guidance)
    }

    fun cosineSimilarity(a: FloatArray, b: FloatArray): Float {
        var ab = 0f; var aa = 0f; var bb = 0f
        for (i in a.indices) {
            ab += a[i] * b[i]
            aa += a[i] * a[i]
            bb += b[i] * b[i]
        }
        val denom = sqrt(aa) * sqrt(bb)
        return if (denom == 0f) 0f else ab / denom
    }
}
