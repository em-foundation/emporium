# EM•EL — em.ml

Private engineering prototype, December 23, 2026. Not a public release or DeepGate product.

## em.ml.deepgate.imu

The model originated in the Silicon Labs Motor Control Framework vibration anomaly example (`autoencoder_quantized.tflite`), was compiled using DeepGate, and was reconstructed in portable EM•Script for internal experiments. This package partitions the previously validated EM•Script implementation without changing its arithmetic. DeepGate is acknowledged as the compiler provider; no endorsement or affiliation is implied.

Original EM•Script source SHA-256: `1ee945c23d1abd4187e07be15263f8d6ff8cbdc7cafeb18652fa954f0dfdafd2`. This prototype is intended for private non-commercial development, subject to applicable model/source licences and DeepGate platform terms. Do not publish or redistribute without confirming the rights.

Place `em.ml/` alongside `em.core/` in the Emporium workspace. Select the usual flash setup and board; use the pinned Emporium CLI or IDE.

- `TestP.em.ts`: build and load the staged version alone. The all-zero input should produce approximately 0.007018. Debug D brackets the prediction, as in the original.
- `EquivalenceP.em.ts`: build this on a board with enough flash for both model implementations. Compares reference and staged scores exactly on four deterministic synthetic windows. Expect four PASS lines and zero failures. Do not use this program for footprint or timing comparisons.
- `Reference.em.ts`: original inference implementation, with only the standalone harness removed so that it can be called by EquivalenceP.
- `Encoder.em.ts` and `Decoder.em.ts`: own their tables and kernels. They exchange a caller-owned 16-byte latent vector. The 360-byte normalized input remains live for reconstruction scoring.
- `Autoencoder.em.ts`: portable sequencer; no physical overlays.
- `model-graph.json`: first neutral graph description with original constant offsets, operations, quantization parameters, and stages.

Encoder table constants: 24,252 B; decoder table constants: 23,528 B. These are exact table payloads, not measured linker sections. The encoder and decoder have separate working buffers and kernels; physical residency and stack reuse are not yet established.

Host-side source-table and operation-call verification reproduced identical INT8 reconstruction on 68 deterministic inputs (four test patterns plus 64 seeded random windows). No Emporium target compile, on-target execution, or overlay validation has been performed in this workspace; these are the next steps.
