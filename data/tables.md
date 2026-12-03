# Survey evidence tables

Built from 316 records (survey/records). Scope "core 3D/4D" = tracker Parts 0-9; "background" = Parts 10-11. Counts are papers unless stated.

## T0. Corpus and evidence statistics

| statistic | value |
|---|---|
| quoted values | 9197 |
| quoted from paper text | 7100 |
| quoted from page summary | 2087 |
| values flagged assumed | 308 |
| derived values (arithmetic shown) | 247 |
| values not specified | 725 |
| quoted from code | 10 |
| papers (records) | 316 |
| core 3D/4D papers | 203 |
| background papers | 113 |
| papers with paper text | 309 |
| papers with pinned code clone | 247 |
| open-question items | 4156 |
| open-question items re-categorised after full reading | 331 |
| core method kind: generative | 114 |
| core method kind: generative prior + reconstruction | 57 |
| core method kind: regression / feed-forward | 10 |
| core method kind: dataset or benchmark | 7 |
| core method kind: analysis or training method | 7 |
| core method kind: tokenizer / autoencoder | 4 |
| core method kind: optimisation / SLAM | 4 |
| core papers published 2018 | 1 |
| core papers published 2021 | 1 |
| core papers published 2022 | 3 |
| core papers published 2023 | 13 |
| core papers published 2024 | 53 |
| core papers published 2025 | 113 |
| core papers published 2026 | 19 |

## T1. Denoiser of the main generator, by survey section (core)

First generators entry per paper; "no generator" = regression/SLAM/dataset papers.

| section | papers | DiT | MM-DiT | other transformer | U-Net + transformer | U-Net | not specified | no generator |
|---|---|---|---|---|---|---|---|---|
| Foundations | 16 | 10 | 1 | 1 | 0 | 4 | 0 | 0 |
| 2D-to-3D transfer | 55 | 25 | 4 | 2 | 5 | 19 | 0 | 0 |
| Native 3D latents | 49 | 26 | 3 | 14 | 4 | 2 | 0 | 0 |
| Gaussian-splatting generation | 9 | 2 | 1 | 1 | 0 | 4 | 0 | 1 |
| 4D | 20 | 8 | 1 | 1 | 5 | 4 | 0 | 1 |
| Generative reconstruction | 29 | 2 | 0 | 1 | 0 | 21 | 0 | 5 |
| Pose, localisation and SLAM | 18 | 3 | 0 | 4 | 0 | 5 | 0 | 6 |
| Datasets and benchmarks | 7 | 0 | 0 | 0 | 0 | 0 | 0 | 7 |

## T1b. Transformer vs U-Net denoisers by publication year (core generative papers)

| year | generative papers | transformer denoiser | U-Net (incl. hybrid) | transformer share |
|---|---|---|---|---|
| 2022 | 2 | 0 | 2 | 0% |
| 2023 | 12 | 6 | 6 | 50% |
| 2024 | 45 | 17 | 28 | 38% |
| 2025 | 106 | 72 | 34 | 68% |
| 2026 | 18 | 15 | 3 | 83% |

## T2. Where 3D/4D consistency is enforced (primary locus), by section (core)

| section | papers | native 3D/4D latent | not applicable | multi-view or 3D attention | 3D cache or geometry warping | explicit 3D/4D representation optimised | camera conditioning | feed-forward 3D decoder | rendered 3D features as conditioning | test-time optimisation or distillation | native 3D/4D representation (no latent) | frame memory or retrieval (no geometry) | consistency loss during training |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Foundations | 16 | 0 | 16 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2D-to-3D transfer | 55 | 2 | 3 | 12 | 16 | 2 | 13 | 2 | 2 | 0 | 0 | 1 | 2 |
| Native 3D latents | 49 | 43 | 0 | 2 | 0 | 0 | 0 | 1 | 0 | 0 | 3 | 0 | 0 |
| Gaussian-splatting generation | 9 | 4 | 0 | 2 | 0 | 1 | 0 | 1 | 0 | 0 | 1 | 0 | 0 |
| 4D | 20 | 6 | 0 | 6 | 0 | 2 | 0 | 1 | 4 | 0 | 0 | 1 | 0 |
| Generative reconstruction | 29 | 2 | 2 | 0 | 1 | 6 | 0 | 6 | 5 | 7 | 0 | 0 | 0 |
| Pose, localisation and SLAM | 18 | 0 | 4 | 4 | 1 | 4 | 0 | 1 | 0 | 2 | 1 | 1 | 0 |
| Datasets and benchmarks | 7 | 0 | 6 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| all core papers (primary) | 203 | 57 | 31 | 26 | 18 | 15 | 13 | 13 | 11 | 9 | 5 | 3 | 2 |
| all core papers (secondary mentions) | 144 | 5 | 1 | 28 | 12 | 25 | 31 | 11 | 9 | 15 | 2 | 3 | 2 |

## T3. Pretrained models inherited by core 3D/4D papers, by role

A paper counts once per (model family, role). Name normalisation is keyword-based; spot-check before citing.

| model family | uses | VAE / tokenizer | condition encoder | data generator | denoiser initialisation | frozen denoiser | frozen feature extractor | other | reconstruction model | teacher / distillation source |
|---|---|---|---|---|---|---|---|---|---|---|
| Stable Diffusion | 53 | 20 | 1 | 1 | 23 | 6 | 1 | 1 | 0 | 0 |
| CLIP | 51 | 0 | 47 | 0 | 0 | 0 | 4 | 0 | 0 | 0 |
| DINOv2 | 38 | 0 | 21 | 0 | 0 | 0 | 16 | 1 | 0 | 0 |
| Stable Video Diffusion | 30 | 9 | 0 | 1 | 15 | 5 | 0 | 0 | 0 | 0 |
| CogVideoX | 23 | 12 | 0 | 0 | 10 | 1 | 0 | 0 | 0 | 0 |
| TRELLIS | 23 | 5 | 0 | 0 | 6 | 2 | 0 | 9 | 0 | 1 |
| Wan | 20 | 7 | 0 | 1 | 7 | 5 | 0 | 0 | 0 | 0 |
| DUSt3R/MASt3R | 19 | 0 | 0 | 3 | 0 | 0 | 1 | 2 | 13 | 0 |
| T5/umT5 | 16 | 0 | 16 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| DINO/DINOv2 | 13 | 0 | 8 | 0 | 2 | 0 | 3 | 0 | 0 | 0 |
| VGGT | 12 | 0 | 1 | 0 | 0 | 0 | 2 | 0 | 9 | 0 |
| FLUX | 12 | 1 | 0 | 5 | 1 | 1 | 2 | 2 | 0 | 0 |
| Depth Anything | 9 | 0 | 0 | 0 | 0 | 0 | 6 | 1 | 1 | 1 |
| Qwen(-VL) | 6 | 0 | 0 | 4 | 1 | 0 | 0 | 1 | 0 | 0 |
| DynamiCrafter | 6 | 0 | 0 | 0 | 3 | 3 | 0 | 0 | 0 | 0 |
| Cosmos | 6 | 2 | 0 | 0 | 2 | 1 | 0 | 0 | 0 | 1 |
| 3DShape2VecSet | 5 | 1 | 0 | 0 | 0 | 0 | 0 | 4 | 0 | 0 |
| HunyuanVideo | 5 | 2 | 1 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| MVDream/ImageDream | 4 | 0 | 0 | 2 | 0 | 0 | 0 | 2 | 0 | 0 |
| GPT-4/4V/4o | 4 | 0 | 0 | 1 | 0 | 0 | 0 | 3 | 0 | 0 |
| Zero-1-to-3 / Zero123++ | 4 | 0 | 0 | 0 | 1 | 2 | 0 | 1 | 0 | 0 |
| TripoSG | 4 | 1 | 0 | 0 | 2 | 0 | 0 | 1 | 0 | 0 |
| Marigold | 4 | 0 | 0 | 1 | 1 | 1 | 0 | 0 | 1 | 0 |
| Hunyuan3D | 3 | 0 | 0 | 0 | 1 | 0 | 0 | 1 | 0 | 1 |
| LGM | 2 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 1 | 0 |
| Stable Virtual Camera | 2 | 0 | 0 | 0 | 1 | 1 | 0 | 0 | 0 | 0 |
| PixArt | 1 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |

## T4. Token budget per sample of each generative stage (core)

Free-text values as recorded; derived values show their arithmetic in the record.

| section | paper | generator stage | tokens per sample | source |
|---|---|---|---|---|
| Foundations | cogvideox | text-to-video expert transformer (5B and 2B) | 17550 video tokens + 226 text tokens = 17776 (49 frames at 480x720, 5B) | page |
| Foundations | dit | DiT-XL/2 latent denoiser | 256 (16x16 grid, p=2 on 32x32 latent) | derived |
| Foundations | latte | video latent denoiser (Latte-XL/2, Variant 1) | 4096 (16 frames x 16x16 patches); spatial pass 256, temporal pass 16 | derived |
| Foundations | ldm | text-to-image LDM-KL-8 UNet | 1024 latent positions (32x32 grid); text conditioning is a separate token sequence | derived |
| Foundations | ltx-video | latent video transformer (LTX-Video, 1.9B) | 6144 tokens for 121 frames at 768x512 | page |
| Foundations | open-sora | STDiT3 video denoiser | 3840 for a 51-frame 256x256 clip (15x16x16 latent tokens); larger buckets up to 720p x 102 | page |
| Foundations | open-sora-plan | Joint Image-Video Skiparse Denoiser (Cross-DiT) | not specified (patch 1x2x2 on the latent; depends on resolution) | paper §2.2 |
| Foundations | pixart-alpha | text-to-image DiT | 4096 latent tokens at 1024 px (+120 text tokens via cross-attention) | derived |
| Foundations | repa | class-conditional SiT-XL/2 latent denoiser | 256 (16x16 patches, patch size 2) | derived |
| Foundations | sd3 | MM-DiT latent rectified-flow denoiser | 4096 image tokens (1024x1024 image) plus 154 text tokens | derived |
| Foundations | sit | SiT-XL/2 latent denoiser | 256 (patch size 2 on 32x32 latent) | derived |
| Foundations | step-video-t2v | 3D full-attention DiT (30B) | 75,888 tokens for 204 frames at 544x992 (patch size 1) | page |
| Foundations | uvit | U-ViT-H/2 latent denoiser | 258 (256 patch tokens + 1 time + 1 condition token) | derived |
| 2D-to-3D transfer | ac3d | VDiT-CC: frozen 11.5B video DiT with ControlNet-style camera | 1872 tokens for 49 x 144 x 256 (13 x 18 x 32 latent, 2 x 2 patches); resolution assumed fr | assumed |
| 2D-to-3D transfer | aether | joint colour + disparity + raymap video denoiser | 14,850 (11 × 30 × 45 patches at 480 × 720; 11 latent frames) | page |
| 2D-to-3D transfer | camco | SVD image-to-video U-Net with camera adapters and epipolar a | 14 frames × 32×32 latent positions = 14,336 | derived |
| 2D-to-3D transfer | cameractrl | AnimateDiff V3 text-to-video U-Net with camera adapter (froz | 16 frames x 32 x 48 latent positions = 24576 latent positions | derived |
| 2D-to-3D transfer | cami2v | DynamiCrafter image-to-video latent diffusion with pose enco | 16 frames × 32×32 latent positions = 16,384 | derived |
| 2D-to-3D transfer | cat3d | multi-view latent diffusion (8 slots) | 8,192 tokens at a 32x32 joint-attention site (8 views x 1,024) | page |
| 2D-to-3D transfer | cavia | SVD-based multi-view video denoiser with cross-view and cros | cross-frame attention 14×32×32 = 14,336 tokens per view; cross-view attention 2×32×32 = 2, | derived |
| 2D-to-3D transfer | confctrl | Wan2.1-InP DiT with Kalman DiT blocks | 2,304 tokens (9 x 16 x 16) for the main stream, plus two side streams of 2,304 | assumed |
| 2D-to-3D transfer | cosmos | Cosmos-Predict1 diffusion WFM (7B / 14B Text2World; Video2Wo | 56,320 video tokens at 720p x 121 frames (10,240 at 512p x 57 frames) | paper Table 12 |
| 2D-to-3D transfer | cosmos-transfer1 | Cosmos-Predict1-7B Video2World DiT (frozen) plus control bra | 56,320 video tokens for a 5 s 1280x704 clip at 24 fps (121 frames) | paper §4 |
| 2D-to-3D transfer | epic | CogVideoX-5B-I2V DiT with Anchor-ControlNet (video latents) | 17,550 video tokens (13 x 30 x 45) plus 226 text tokens | page |
| 2D-to-3D transfer | flexworld | video-to-video diffusion (CogVideoX-5B-I2V fine-tuned with v | 17,550 video tokens (13 x 30 x 45 for 49 frames at 480x720) plus 226 text tokens | page |
| 2D-to-3D transfer | geometry-forcing | DFoT U-ViT video diffusion (RealEstate10K, camera-conditione | 16,384 (16 frames × 32 × 32) at the tap level | page |
| 2D-to-3D transfer | hunyuan-gamecraft | HunyuanVideo MM-DiT with action encoder and hybrid history c | 64,800 video tokens (+ 256 text) per chunk at 720p | page |
| 2D-to-3D transfer | hunyuan3d-1 | multi-view diffusion (6-view grid; lite SD-2.1, standard SD- | 6 views in one grid image: 960×640 (lite) or 1536×1024 (standard) pixels; SD VAE 8x downsa | derived |
| 2D-to-3D transfer | hunyuanvideo | HunyuanVideo DiT (20 dual-stream + 40 single-stream blocks) | 118,800 video tokens (33 x 45 x 80) at 720p x 129 frames; 119,056 with text | page |
| 2D-to-3D transfer | hunyuanworld | Panorama-DiT (FLUX.1-dev / FLUX.1-Fill-dev + LoRA, text- and | 7,380 image tokens (60 x 123 with circular extension) plus 512 text tokens | page |
| 2D-to-3D transfer | hunyuanworld | Layer completion (FLUX.1-Fill-dev + LoRA, scene and sky inpa | 7,380 image tokens (same 960x1920 panorama packing as the Panorama-DiT) | derived |
| 2D-to-3D transfer | infinicube | voxel world latent diffusion (XCube-style, dense 3D U-Net) | 262,144 latent cells (64^3) per chunk; attention only at 16^3 (4,096 tokens) and 8^3 (512) | page |
| 2D-to-3D transfer | magicdrive-v2 | MVDiT latent video denoiser with control branch | 1,939,800 (6 views × 61 × 53 × 100) at 6 × 241 × 848 × 1600 | page |
| 2D-to-3D transfer | matrix-3d | trajectory-guided panoramic video diffusion (Wan2.1-I2V-14B  | 37,800 (21 × 30 × 60) at 480 × 960, 81 frames | page |
| 2D-to-3D transfer | matrix-game-2 | foundation model: bidirectional action-conditioned DiT (SkyR | 13,200 (15 latent frames x 880 tokens per latent frame, 57 pixel frames at 352x640) | page |
| 2D-to-3D transfer | matrix-game-2 | causal few-step student (ODE initialisation then DMD Self-Fo | 6 x 880 = 5,280 cached positions per block (6-frame local window, 880 tokens per latent fr | derived |
| 2D-to-3D transfer | motionctrl | LVDM / VideoCrafter1 video latent diffusion with CMCM and OM | 16 frames × 32×32 latent positions (4-channel) = 16,384 spatial positions | derived |
| 2D-to-3D transfer | mvdream | multi-view U-Net (4 views) | 4,096 tokens (4 views x 1,024) in joint self-attention | page |
| 2D-to-3D transfer | nvs-solver | frozen SVD video U-Net with warp-guided sampler | 230,400 latent positions per clip (25 x 72 x 128) | derived |
| 2D-to-3D transfer | omniview | camera-conditioned Wan 2.1 video DiT | 1,560 tokens per latent frame (assumed 480x832); target 10 latent frames = 15,600 tokens p | assumed |
| 2D-to-3D transfer | spatial-memory-wm | memory-conditioned video DiT (CogVideoX-5B-I2V from DaS, plu | 17,550 video tokens + 226 text tokens (49 frames at 480x720); condition stream has 17,550  | page |
| 2D-to-3D transfer | stable-virtual-camera | multi-view U-Net (21 slots) | 27,216 tokens (21 x 36^2) at the joint output factor-two site | page |
| 2D-to-3D transfer | syncammaster | multi-view video DiT (frozen base + trainable MVS modules) | 65,520 tokens per sample in the released port (2 views x 21 latent frames x 1,560 tokens/f | derived |
| 2D-to-3D transfer | trajectorycrafter | dual-stream conditional video DiT (CogVideoX-Fun-5B with Ref | 13,104 view tokens plus 226 text tokens; reference tokens 3,024 in the release (first 10 f | page |
| 2D-to-3D transfer | uni3c | Wan2.1-I2V video DiT (frozen) with PCDController branch | 21 × 60 × 96 = 120,960 latent positions at 480×768 and 81 frames (before transformer patch | derived |
| 2D-to-3D transfer | vd3d | SnapVideo-style FIT base video generator with Plücker branch | 2304 video tokens (16 x 9 x 16) read into M latent tokens | derived |
| 2D-to-3D transfer | viewcrafter | point-conditioned video U-Net | 230,400 latent positions per clip (25 x 72 x 128) | derived |
| 2D-to-3D transfer | voyager | HunyuanVideo-I2V DiT with depth-fused packed RGB-D frames an | 40,560 video tokens (13 x 65 x 48) per 49-frame 512x768 clip plus 540 text-stream tokens | page |
| 2D-to-3D transfer | wan | Wan T2V DiT (14B: 40 blocks; 1.3B: 30 blocks) | 75,600 video tokens (21 x 45 x 80) at 81 frames x 720 x 1280 | page |
| 2D-to-3D transfer | wan | Wan I2V DiT (36 input channels: noise latent, mask, conditio | same grid as T2V: 75,600 at 81 x 720 x 1280 | derived |
| 2D-to-3D transfer | wonder3d | cross-domain multi-view U-Net (6 normal + 6 colour latents) | 12,288 queries at the 32x32 level (12 slots x 1,024) | page |
| 2D-to-3D transfer | wonderland | Camera-guided video DiT (CogVideoX-5B-I2V with ControlNet br | 17,550 visual tokens (13 x 30 x 45) plus 226 text tokens | page |
| 2D-to-3D transfer | worldforge | frozen Wan2.1 I2V-14B video DiT with guided sampling | 10,920 tokens of width 5120 (25 frames at 480x832) | assumed |
| 2D-to-3D transfer | worldmem | Oasis-based conditional DiT with memory blocks (Diffusion Fo | 144 per frame (9 × 16 patches); 8 context + 8 memory frames = 2,304 | derived |
| 2D-to-3D transfer | zero-1-to-3 | view-conditioned latent diffusion (one target view per call) | 1,024 latent positions per generated view (32 x 32) | derived |
| 2D-to-3D transfer | zero123pp | tiled six-view latent diffusion | 9,600 grid tokens at U-Net level 1 (120 x 80) | page |
| Native 3D latents | 3dshape2vecset | latent-set denoiser (EDM) | 512 latent tokens (32 channels each) | derived |
| Native 3D latents | 3dtopia-xl | latent primitive DiT | 2048 (one per primitive) | page §2 |
| Native 3D latents | amodal3r | Stage 1: sparse-structure flow transformer | 4096 (16^3 latent grid) | page §1 |
| Native 3D latents | amodal3r | Stage 2: structured-latent (SLAT) flow transformer | L active voxels (not reported; variable per object) | page §1 |
| Native 3D latents | clay | geometry latent DiT | L = 512, then 1024, then 2048 tokens (progressive); 1024 or 2048 for reported results | page |
| Native 3D latents | cod-vae | latent diffusion on COD-VAE latents | 64 (headline); 32 and 1024 variants | page §1 |
| Native 3D latents | craftsman3d | latent-set DiT (multi-view conditioned) | 768 latent tokens (diffusion config) | page §3 |
| Native 3D latents | direct3d | D3D-DiT (triplane latent) | 768 (16x48 patches of the 32x96 latent, 2x2 patch) | derived |
| Native 3D latents | direct3d-s2 | SS-DiT with spatial sparse attention (sparse SDF latent) | about 45,904 tokens at 1024^3 (about 10,655 at 512^3; 2,058 at 256^3) | paper Table 1 |
| Native 3D latents | direct3d-s2 | sparse-structure index predictor DiT (which latent sites exi | 4096 (code release) | assumed |
| Native 3D latents | dora | downstream image-to-3D DiT on Dora-VAE latents | 1280 (latent code length of the VAE) | page §2 |
| Native 3D latents | dso | TRELLIS sparse-structure flow transformer (fine-tuned with L | 4096 (16^3 latent grid) | page §2 |
| Native 3D latents | dvd | Discrete voxel DiT (stage-1 occupancy scaffold) | 4,096 tokens of 4x4x4 voxels (262,144 voxels) | page §1 |
| Native 3D latents | earthcrafter | ClassSFM (dense occupancy of 32^3 coarse grid) | 4096 (16^3 after patchify of the 32^3 grid) | derived |
| Native 3D latents | earthcrafter | LatentSFM (sparse structural latents) | not specified (N8 occupied latent voxels per scene is not reported) | page §2.1 |
| Native 3D latents | earthcrafter | TexFM (sparse textural latents on fine voxels) | not specified (up to 250k sampled training voxels per scene) | paper §Experiments |
| Native 3D latents | eva01 | Generation expert E_gen: sparse structure, then shape, then  | not specified; bounded by a 30K (stage 2-3) to 60K (stage 4-5) max context window per samp | paper Table 2 |
| Native 3D latents | flashvdm | distilled Hunyuan3D-2 DiT (Hunyuan3D-2 Turbo) | 3072 | page §1 |
| Native 3D latents | flux3d | SMDiT (per-voxel FLUX latent on given sparse layout) | not specified for the voxel tokens (L is never reported); 4,096 image tokens from a 128x12 | page §2.1 |
| Native 3D latents | functional-diffusion | functional denoiser (SDF and deformation tasks) | 49152 context points per function for SDF (16384 for deformation); latent count not specif | paper Table 2 |
| Native 3D latents | hi3dgen | NoRLD stage 1: sparse-structure flow (normal-conditioned) | 4096 (16^3 latent grid, patch size 1; both values assumed from Trellis on the page) | assumed |
| Native 3D latents | holopart | part completion latent flow DiT | 512 (paper); 2048 in released checkpoint | page §2.2 |
| Native 3D latents | hunyuan3d-2 | Hunyuan3D-DiT (shape latents) | 3072 (longest released sequence) | paper §3.1 |
| Native 3D latents | hunyuan3d-2-1 | Hunyuan3D-DiT shape flow | 4096 at release (paper: maximum 3072) | page §2.1 |
| Native 3D latents | hunyuan3d-2-1 | Hunyuan3D-Paint PBR multi-view UNet | 4096 per view at the highest UNet level (64x64) | page §2.2 |
| Native 3D latents | hunyuan3d-omni | Hunyuan3D 2.1 DiT with unified control tokens | 4097 (4096 latents + 1 time token; conditioning context 1370 image + N control + 10 type t | derived |
| Native 3D latents | lagem | Level 3 (coarsest) latent denoiser | 128 | derived |
| Native 3D latents | lagem | Level 2 latent denoiser conditioned on level 3 | 512 | derived |
| Native 3D latents | lagem | Level 1 (finest) latent denoiser conditioned on levels 3 and | 2048 | derived |
| Native 3D latents | lattice | VoxSet rectified-flow DiT (detail stage) | 6,144 at end of training; up to 30,720 at test | page §2.1 |
| Native 3D latents | ln3diff | latent diffusion in tri-plane VAE latent | 3072 tokens (3 planes of 32x32) for the DiT with full attention | derived |
| Native 3D latents | make-a-shape | wavelet-coefficient U-ViT diffusion | 97,336 grid positions (46^3 packed voxels); attention only at a 12^3 bottleneck (assumed) | assumed |
| Native 3D latents | michelangelo | ASLDM aligned shape latent diffusion | 512 shape tokens (paper); released configs use 256 | paper §5 |
| Native 3D latents | midi | Multi-instance object DiT (vecset latents per instance) | 2048 tokens per instance (2049 with time token), up to 7 instances at training | derived |
| Native 3D latents | mosaic-sdf | M-SDF Flow Matching transformer | 1026 tokens (class) or 1057 (text), of which 1024 are shape tokens | page |
| Native 3D latents | omnipart | Stage A: autoregressive part-box planner | 1886 prefix tokens plus 6n+2 box tokens | derived |
| Native 3D latents | omnipart | Stage B: part-aware sparse-voxel flow transformer | not specified (depends on active voxels of whole object plus every part) | page §1 |
| Native 3D latents | partcrafter | compositional part-latent flow DiT | N x 512 (e.g. 2048 for 4 parts); up to 16 parts | derived |
| Native 3D latents | partpacker | dual-volume latent rectified-flow DiT | 8192 (2 x 4096) | paper §4.1 |
| Native 3D latents | point-e | base point-cloud diffusion (1K points) | 1,024 point tokens plus 257 context tokens (1 timestep + 256 CLIP patches) | paper §4.3 |
| Native 3D latents | point-e | point-cloud upsampler (1K to 4K points) | 3,072 generated point tokens plus 1,024 conditioning and 257 context tokens | derived |
| Native 3D latents | sam3d | Geometry model (coarse shape + layout) | 4096 shape tokens plus a handful of layout tokens | page doc.md §1 |
| Native 3D latents | sam3d | Texture & Refinement model (sparse structured latent) | number of active voxels (data-dependent) | derived |
| Native 3D latents | seed3d | Seed3D-DiT (geometry) | 4096 (latent length after continued training; joint attention also over image tokens) | derived |
| Native 3D latents | shap-e | latent diffusion over INR latents | 1024 latent tokens (plus conditioning tokens) | paper §4.3 |
| Native 3D latents | spar3d | Point diffusion (512 XYZ+RGB points) | 1,810 (1 time token + 1,297 DINOv2 image tokens + 512 point tokens) | page doc.md §2 |
| Native 3D latents | step1x-3d | geometry rectified-flow MMDiT | 2048 latent tokens (joint sequence 3418 with 1370 condition tokens) | page §2.1 |
| Native 3D latents | texgen | UV texture-map denoiser (hybrid UV conv + sparse 3D point at | 1,048,576 UV texels at 1024x1024 (valid-texel count not reported; each valid texel is also | derived |
| Native 3D latents | textrix | sparse latent rectified-flow DiT (texture / segmentation lat | data dependent; example 40,000 active latent voxels at 128^3 (assumed, not in paper) | assumed |
| Native 3D latents | trellis | G_S sparse-structure flow (dense 16^3 x 8 latent) | 4096 (16^3 latent grid, patch size 1) | assumed |
| Native 3D latents | trellis | G_L sparse structured-latent flow (SLAT on active voxels) | about 20K active voxels on average (64^3 grid); after 2^3 packing the token count L' is no | paper §3.1 |
| Native 3D latents | trellis2 | stage 1 sparse-structure DiT (16^3 occupancy latent) | 4096 (16^3 structure latent) | derived |
| Native 3D latents | trellis2 | stage 2 shape-latent sparse DiT (SC-VAE latent, 32 ch) | about 9.6K tokens (1024^3 output, 64^3 latent grid); about 2.2K at 512^3 | paper Table 1 |
| Native 3D latents | trellis2 | stage 3 material-latent sparse DiT (PBR, concatenated with s | same as stage 2 (about 9.6K at 1024^3), since material latents live on the shape latent's  | derived |
| Native 3D latents | triposg | rectified-flow transformer (shape latents) | 2048 (4096 in the 4B MoE model) | page §1 |
| Native 3D latents | ultra3d | stage 1 VecSet DiT (coarse 512 mesh, voxelised to sparse vox | a few thousand VecSet tokens (exact count not specified) | paper §4.2 |
| Native 3D latents | ultra3d | stage 2 Part-Attention flow DiT (per-voxel latents, 1.8B) | about 60K active voxels at 128 resolution (about 20K at 64) | paper §3.2 |
| Native 3D latents | voxhammer | TRELLIS sparse-structure flow (frozen, edited) | 4096 (16^3 structure latent grid, patch size 1) | derived |
| Native 3D latents | voxhammer | TRELLIS structured-latent flow (frozen, edited) | N active voxels at 64^3 (asset-dependent; about 20,000 in the page example); coarse tokens | derived |
| Native 3D latents | wala | Wavelet-latent U-ViT diffusion | 1728 (12^3 latent voxels, patch size 1) | derived |
| Native 3D latents | xcube | level-1 dense latent diffusion (16^3 latent) | 4096 (dense 16^3 latent grid, level 1) | derived |
| Native 3D latents | xcube | level-2 sparse latent diffusion (128^3 latent on G1) | about 62,500 active voxels (N1, 128^3 grid), estimate | assumed |
| Native 3D latents | ziptok3d | Stage-2 class-conditional EDM on prefix latents (demonstrati | 2 (K=2 prefix tokens of width 32) | paper §4.1 |
| Gaussian-splatting generation | atlas-gaussians | EDM latent diffusion over 512 x d0 latent set | 512 latent tokens (width 16 Objaverse, 4 ShapeNet) | derived |
| Gaussian-splatting generation | diffsplat | multi-view splat-latent denoiser (SD1.5 U-Net main; also SDX | 4096 latent positions (4 views x 32 x 32) for the view-concat U-Net; 4 x 16 x 16 = 1,024 t | derived |
| Gaussian-splatting generation | gaussiananything | stage 1: latent point positions z_x | 768 (latent points) | derived |
| Gaussian-splatting generation | gaussiananything | stage 2: per-point features z_h on fixed positions | 768 (latent points, 10 channels each) | derived |
| Gaussian-splatting generation | gaussiancube | 3D ADM U-Net diffusion on GaussianCube grid | 32768 voxels (32^3 grid x 14 channels), no patchification; attention only at 8^3 and 4^3 | derived |
| Gaussian-splatting generation | ggs | pose-conditioned latent video U-Net with in-denoiser feature | 69,120 feature splats per 8-frame clip (8 frames x 40 x 72 latent pixels x 3 splats); 23,0 | derived |
| Gaussian-splatting generation | gs-voxel | stage 1: sparse-structure flow (coarse occupancy) | 4096 tokens (16^3 sparse-structure latent; assumed from the page, shape not stated in the  | assumed |
| Gaussian-splatting generation | gs-voxel | stage 2: geometry flow (z_g) | about 2,048 active coarse cells (illustrative example on the page, not a paper number) | assumed |
| Gaussian-splatting generation | gs-voxel | stage 3: attribute flow (z_a) | about 2,048 active coarse cells (illustrative example on the page, not a paper number) | assumed |
| Gaussian-splatting generation | l3dg | 3D U-Net latent diffusion on VQ-VAE grid | 32768 dense cells (32^3 grid, 5 channels); occupied subset N2 <= 32768 | derived |
| Gaussian-splatting generation | splatflow | multi-view rectified-flow transformer (SD3-medium MM-DiT) ov | 2048 image tokens per scene (8 views x 16 x 16 patches of size 2 on a 32 x 32 latent) plus | derived |
| 4D | 4dnex | 6D video (RGB + XYZ) flow-matching DiT | 35,100 (13 x 30 x 90 after 1x2x2 patchify of the width-fused latent) | page |
| 4D | 4real | masked Snap Video base stage (reference and freeze-time vide | 16 frames x 36 x 64 = 36,864 pixel positions per base-stage sample (patching of the FIT mo | derived |
| 4D | 4real-video | two-stream 4D video DiT (frozen base blocks + synchronizatio | 64 frames x 72 x 128 pixels = 589,824 pixel positions per grid before patching (72 x 128 t | derived |
| 4D | animateanymesh | Shape-Guided Text-to-Trajectory rectified-flow transformer | 512 latent tokens (FPS on a 4,096-vertex mesh; 1/8 of vertices at inference) | paper §4.1 |
| 4D | cat4d | time-conditioned multi-view video diffusion (M = 3 inputs, N | N = 13 target frames x 64 x 64 latent grid = 53,248 latent positions per call (3D attentio | derived |
| 4D | diffusion4d | 4D-aware orbital video diffusion (24 view-time frames) | 24 frames x 32x32 latent grid = 24,576 positions (1,024 spatial tokens per frame, temporal | derived |
| 4D | dome | spatial-temporal DiT over Occ-VAE latents | 6875 (11 frames x 25 x 25 latent positions, patch 1; spatial attention over 625, temporal  | derived |
| 4D | drivingsphere | OccDreamer region occupancy diffusion (3D U-Net + ControlNet | 48×48×4 = 9,216 latent positions, 8 channels each | derived |
| 4D | drivingsphere | VideoDreamer multi-view video ST-DiT with ControlNet (Open-S | about 11,520 tokens per frame (6 views × 64×120 latent / patch 2×2), assumed from Open-Sor | assumed |
| 4D | dynamiccity | HexPlane DiT on Padded Rollout square map | 1,416 (CarlaSC) / 3,316 (Waymo) valid tokens after patch 2 | page |
| 4D | genxd | multiview-temporal latent video diffusion (SVD U-Net) | 12 frames x 32x32 latent grid = 12,288 positions | derived |
| 4D | geo4d | multi-modal geometry video U-Net (DynamiCrafter fine-tune) | 16 frames × 40×64 latent positions = 40,960 per modality group; 4 groups stacked channel-w | derived |
| 4D | gs-dit | GS-DiT (CogVideoX conditioned on a rendered guidance video) | 8,320 video tokens + 226 text tokens (full 3D attention) | assumed |
| 4D | occsora | trajectory-conditioned DiT over 4D occupancy tokens | 2500 (4 x 25 x 25 spatio-temporal tokens, whole 32-frame clip) | derived |
| 4D | puppet-master | drag-conditioned video U-Net (SVD fine-tune) | 14 frames × 32×32 = 14,336 latent positions (convolutional U-Net, no patch tokens); spatia | derived |
| 4D | sv4d | SV4D view x frame matrix denoiser (8 views x 5 frames) | 40 latents x 72 x 72 = 207,360 positions per pass (spatial attention 5,184 tokens per imag | derived |
| 4D | sv4d-2 | multi-view video diffusion (4 views x 12 frames per pass) | 48 latent images of 72 x 72 (4 views x 12 frames; 3D attention over V x H x W per frame) | derived |
| 4D | tesseract | RGB-DN video diffusion (CogVideoX-5B-I2V with depth-normal h | 15,600 video tokens + 226 text tokens = 15,826 (480 x 640, 49 frames; three modality embed | assumed |
| 4D | uniscene | occupancy DiT (BEV layout to occupancy latent) | 5,000 (8 frames x 625 tokens, patch 2 on 50 x 50 latent) | page |
| 4D | uniscene | multi-view video diffusion conditioned on rendered occupancy | 48 latent frames (6 views x 8 frames) of 4 x 32 x 64 | derived |
| 4D | x-scene | occupancy triplane diffusion (trained from scratch) | 13,200 plane tokens (10,000 + 1,600 + 1,600) | assumed |
| 4D | x-scene | multi-view image diffusion (Stable Diffusion v2.1 initialise | 6 views × 28×50 latent = 8,400 positions at 224×400 (SD VAE 8× assumed) | assumed |
| 4D | x-scene | multi-view video diffusion (temporal attention on the image  | 7 frames × 6 views × 28×50 = 58,800 latent positions per clip at 224×400 | derived |
| Generative reconstruction | 3dgs-enhancer | video diffusion restoration (SVD fine-tune) | 25 frames × 64×64 latent = 102,400 positions per window | derived |
| Generative reconstruction | bolt3d | multi-view latent diffusion over image + geometry latents of | 16 views x 64x64 latent positions = 65,536 latent positions (23 input channels each) | derived |
| Generative reconstruction | deceptive-nerf | deceptive diffusion model (Stable Diffusion + ControlNet ima | one 512×512 image per call, i.e. 64×64 = 4,096 latent positions (SD VAE 8× assumed) | assumed |
| Generative reconstruction | depthcrafter | video-conditioned depth-sequence denoiser (SVD U-Net) | up to 110 frames x (40x80) latent grid at the 320x640 training resolution (4 channels per  | derived |
| Generative reconstruction | difix3d | Difix single-step image diffusion fixer (SD-Turbo with refer | V = 2 views × 72×128 latent = 18,432 positions attended jointly in the reference mixing la | derived |
| Generative reconstruction | flowr | multi-view flow-matching DiT from rendering latents to real- | 91K tokens for 45 views at 540x960 in one forward pass | paper §1 |
| Generative reconstruction | gaussian-scenes | RGBD image-to-image Stable Diffusion 2 U-Net (artifact repai | 4096 latent positions (64x64) per 512x512 training crop, one novel view per sample | derived |
| Generative reconstruction | genfusion | reconstruction-driven RGB-D video diffusion (fine-tuned Dyna | 16 frames x 64 x 120 latent positions at 960x512 (4 channels) | derived |
| Generative reconstruction | gs-gs | SDXL + depth adapter with per-scene LoRA (pseudo-view halluc | 12,288 latent positions (96 x 128) per pseudo view, page-assumed resolution 768 x 1024 | assumed |
| Generative reconstruction | gsfix3d | GSFixer image-repair denoiser (SD-2 U-Net, conditioned on me | 4800 latent positions (60x80) per repaired view | derived |
| Generative reconstruction | gsfixer | reference-guided video restoration DiT (CogVideoX-5B-I2V plu | 17550 view tokens (13x60x90 latent patchified) plus 1850 fusion tokens of reference condit | paper App. A |
| Generative reconstruction | infusion | latent diffusion depth-inpainting U-Net | 6912 latent positions (72x96) per depth map, single reference view | derived |
| Generative reconstruction | lotus | single-step annotation latent denoiser (SD-2 U-Net; Lotus-G  | not specified: 4-channel latent at 1/8 of the training resolution (e.g. 72x96 for 576x768  | derived |
| Generative reconstruction | marigold | image-conditioned depth latent denoiser (SD-2 U-Net) | not specified: U-Net on a 4-channel latent at 1/8 of the input resolution (e.g. 60x80 for  | derived |
| Generative reconstruction | mvsplat360 | SVD refinement U-Net conditioned on rendered Gaussian featur | 14 frames per training clip at 4 x 64 x 120 latent (2h x 2w input 512x960 divided by 8) | derived |
| Generative reconstruction | nerfiller | SD-2 inpainting U-Net (Grid Prior, Joint Multi-View Inpainti | each grid: 4 views at quarter resolution in one image; 512x512 views give 256x256 tiles, 6 | derived |
| Generative reconstruction | reconfusion | multi-view-conditioned novel-view image diffusion (latent U- | 64×64 = 4,096 latent positions (8 channels) per novel view | derived |
| Generative reconstruction | scene-grounding-3dgs | ViewCrafter video diffusion with scene-grounding guidance (f | 56,000 latent positions per sequence (25 frames x 40 x 56) | derived |
| Generative reconstruction | sgd | SD-1.5 U-Net with reference-image pathway and depth ControlN | 4096 latent positions (64x64) per 512x512 pseudo-view image | derived |
| Generative reconstruction | vidsplat | Wan2.1 I2V video diffusion with geometry-guided stage-wise d | 9,360 tokens per clip (assumed 21 frames at 480x832) | assumed |
| Pose, localisation and SLAM | bevdiffloc | pose-diffusion transformer denoiser on BEV features (end-to- | 3 noisy pose tokens per tuple at test time (6 in training with stitched images, per page) | derived |
| Pose, localisation and SLAM | diffplace | MagicDrive multi-view street-view diffusion with trainable p | 6 views x 28x50 latent grid = 8,400 positions per sample | derived |
| Pose, localisation and SLAM | diffusion-lidar-pr | position-diffusion denoiser conditioned on LiDAR scan featur | 1 token of width 256 (515-number input vector mapped to 256) per candidate position | derived |
| Pose, localisation and SLAM | diffusionsfm | ray origin and endpoint denoiser (DiT + DPT head, pixel spac | N images x 16x16 = 256 DiT patch tokens per image (dense output 256x256 via DPT) | derived |
| Pose, localisation and SLAM | extreme-two-view | Zero123 novel-view diffusion (frozen, used as offline front- | 128 generated views x 256x256 pixels (latent 32x32x4 per view, 8x VAE) | derived |
| Pose, localisation and SLAM | id-pose | Zero-1-to-3 noise predictor (frozen, used as a pose-scoring  | 4x32x32 latent entries per image (code) | page |
| Pose, localisation and SLAM | matrix3d-pm | multi-view multi-modal DiT (encoder 20 blocks, decoder 40 bl | up to 8 views, each with image (256 or 512 px, SDXL VAE), ray map 16x16 (32x32 in stage 3) | derived |
| Pose, localisation and SLAM | posediffusion | camera-parameter diffusion denoiser (8-layer transformer enc | N tokens, one per input image (3-20 frames in training), each an 8-dimensional camera | derived |
| Pose, localisation and SLAM | raydiffusion | ray-bundle denoiser (DiT, 16 blocks) | N images x 16x16 = 256 ray tokens per image (N = 2-8) | derived |
| Pose, localisation and SLAM | unpose | Wonder3D multi-view diffusion (frozen, front-end initialiser | 6 views x 32x32 latent = 6,144 positions (256 px, 8x VAE; sizes assumed on page) | assumed |

## T5. Reproducibility audit: open-question items by category

Items = numbered §6.3 "Ambiguities and open questions" of each explainer page, re-categorised from full text.

| group | papers | items | paper vs code | paper silent, nowhere | paper silent, code fills | paper internal inconsistency | convention or interpretation | other | nominal vs counted size | release differs from paper |
|---|---|---|---|---|---|---|---|---|---|---|
| all papers | 316 | 4156 | 1028 | 1004 | 794 | 510 | 461 | 187 | 87 | 85 |
| Foundations | 16 | 243 | 45 | 73 | 66 | 24 | 30 | 2 | 2 | 1 |
| 2D-to-3D transfer | 55 | 656 | 225 | 153 | 98 | 63 | 62 | 26 | 14 | 15 |
| Native 3D latents | 50 | 697 | 160 | 256 | 128 | 45 | 74 | 16 | 8 | 10 |
| Gaussian-splatting generation | 9 | 128 | 32 | 44 | 30 | 5 | 14 | 1 | 1 | 1 |
| 4D | 20 | 240 | 86 | 52 | 23 | 29 | 33 | 8 | 5 | 4 |
| Generative reconstruction | 29 | 375 | 116 | 88 | 63 | 42 | 43 | 13 | 3 | 7 |
| Pose, localisation and SLAM | 18 | 212 | 65 | 49 | 31 | 38 | 24 | 4 | 0 | 1 |
| Datasets and benchmarks | 7 | 84 | 19 | 23 | 11 | 15 | 4 | 7 | 0 | 5 |
| Background | 112 | 1521 | 280 | 266 | 344 | 249 | 177 | 110 | 54 | 41 |

## T5b. Papers with the most paper-vs-code items

| paper | paper-vs-code items |
|---|---|
| posediffusion | 11 |
| infinicube | 10 |
| gaussian-scenes | 10 |
| vggt | 9 |
| uniscene | 9 |
| infusion | 9 |
| hunyuanworld | 9 |
| g4splat | 9 |
| 3dtopia-xl | 9 |
| worldforge | 8 |
| wonderjourney | 8 |
| step1x-3d | 8 |
| puppet-master | 8 |
| matrix-3d | 8 |
| ln3diff | 8 |

## T6. Benchmarks used by core 3D/4D papers (keyword-matched over benchmark names and protocols)

A paper counts once per benchmark. Keyword matching; check the record before citing a specific paper.

| benchmark | core papers | main sections |
|---|---|---|
| RealEstate10K | 38 | 2D-to-3D transfer 26; Generative reconstruction 6; Pose, localisation and SLAM 3 |
| Objaverse(-XL) | 22 | Native 3D latents 14; Gaussian-splatting generation 3; 4D 3 |
| GSO / Google Scanned Objects | 21 | Native 3D latents 9; Generative reconstruction 5; 2D-to-3D transfer 3 |
| DL3DV | 19 | Generative reconstruction 10; 2D-to-3D transfer 7; Datasets and benchmarks 1 |
| user study | 19 | Native 3D latents 7; 2D-to-3D transfer 6; 4D 4 |
| Mip-NeRF 360 | 15 | Generative reconstruction 11; 2D-to-3D transfer 3; Datasets and benchmarks 1 |
| VBench | 15 | 2D-to-3D transfer 8; Foundations 4; 4D 2 |
| Tanks and Temples | 15 | 2D-to-3D transfer 11; Generative reconstruction 3; Pose, localisation and SLAM 1 |
| ScanNet / ScanNet++ | 13 | Generative reconstruction 7; 2D-to-3D transfer 2; Pose, localisation and SLAM 2 |
| NYUv2 | 13 | Native 3D latents 6; Generative reconstruction 3; 2D-to-3D transfer 2 |
| ShapeNet | 12 | Native 3D latents 9; Gaussian-splatting generation 2; Datasets and benchmarks 1 |
| CO3D | 11 | Pose, localisation and SLAM 7; Generative reconstruction 2; 2D-to-3D transfer 2 |
| KITTI(-360) | 10 | Generative reconstruction 5; Pose, localisation and SLAM 3; 2D-to-3D transfer 1 |
| LLFF | 9 | Generative reconstruction 4; 2D-to-3D transfer 4; 4D 1 |
| DTU | 9 | Generative reconstruction 3; Pose, localisation and SLAM 3; 2D-to-3D transfer 2 |
| nuScenes | 8 | 4D 5; Pose, localisation and SLAM 2; 2D-to-3D transfer 1 |
| ImageNet | 8 | Foundations 7; 2D-to-3D transfer 1 |
| OmniObject3D | 8 | Generative reconstruction 3; 2D-to-3D transfer 2; Gaussian-splatting generation 1 |
| TUM RGB-D | 7 | Pose, localisation and SLAM 5; 2D-to-3D transfer 1; 4D 1 |
| Toys4k | 7 | Native 3D latents 7 |
| Sintel | 5 | Generative reconstruction 2; 2D-to-3D transfer 1; Pose, localisation and SLAM 1 |
| ETH3D | 5 | Pose, localisation and SLAM 3; Generative reconstruction 2 |
| Waymo | 5 | 2D-to-3D transfer 3; 4D 1; Native 3D latents 1 |
| Replica | 4 | Generative reconstruction 4 |
| 7-Scenes | 3 | Pose, localisation and SLAM 3 |
| Consistent4D | 3 | 4D 3 |
| WorldScore | 3 | 2D-to-3D transfer 2; Datasets and benchmarks 1 |
| Occ3D | 2 | 4D 2 |
| NVIDIA dynamic scenes | 1 | 4D 1 |

## T7. Method kind by inference mode (core): the generation-reconstruction axis

| method kind | papers | feed-forward | feed-forward + per-scene optimisation | per-scene optimisation | online / incremental | not applicable / not specified |
|---|---|---|---|---|---|---|
| generative | 114 | 104 | 4 | 0 | 6 | 0 |
| generative prior + reconstruction | 57 | 13 | 23 | 17 | 4 | 0 |
| regression / feed-forward | 10 | 7 | 2 | 0 | 1 | 0 |
| dataset or benchmark | 7 | 2 | 0 | 0 | 0 | 5 |
| analysis or training method | 7 | 6 | 0 | 0 | 1 | 0 |
| tokenizer / autoencoder | 4 | 4 | 0 | 0 | 0 | 0 |
| optimisation / SLAM | 4 | 0 | 0 | 0 | 4 | 0 |

## T8. Paper-reported sizes checked on the pages (compare with page counts; the ✗ cases are nominal names)

The page json holds the counted totals and the ✓/✗ check; join on paper id.

| paper | config | reported size |
|---|---|---|
| dit | dit-s | 3.3e+07 |
| dit | dit-b | 1.3e+08 |
| dit | dit-l | 4.58e+08 |
| dit | dit-xl | 6.75e+08 |
| uvit | h | 5.01e+08 |
| uvit | l | 2.87e+08 |
| sit | s2 | 3.3e+07 |
| sit | b2 | 1.3e+08 |
| sit | l2 | 4.58e+08 |
| sit | xl2 | 6.75e+08 |
| flow-matching | main | 2.951e+08 |
| rectified-flow | main | 6.18e+07 |
| ldm | main | 1.45e+09 |
| sd3 | d15 | 5e+08 |
| sd3 | d18 | 8.6e+08 |
| sd3 | d24 | 2.028e+09 |
| sd3 | d30 | 3.96e+09 |
| sd3 | d38 | 8.057e+09 |
| pixart-alpha | main | 6.11e+08 |
| repa | b2 | 1.3e+08 |
| repa | l2 | 4.58e+08 |
| repa | xl2 | 6.75e+08 |
| latte | xl | 6.737e+08 |
| latte | l | 4.568e+08 |
| latte | b | 1.295e+08 |
| latte | s | 3.248e+07 |
| cogvideox | cogvideox-5b | 5.57e+09 |
| cogvideox | cogvideox-2b | 1.69e+09 |
| open-sora | xl | 1.208e+09 |
| open-sora-plan | main | 2.772e+09 |
| ltx-video | main | 1.923e+09 |
| step-video-t2v | main | 2.934e+10 |
| 3dshape2vecset | main | 1.062e+08 |
| point-e | b40m | 4.047e+07 |
| point-e | b300m | 3.118e+08 |
| point-e | b1b | 1.244e+09 |
| shap-e | text | 4.4e+08 |
| michelangelo | paper-img | 1.852e+08 |
| michelangelo | paper-txt | 1.852e+08 |
| functional-diffusion | main | 9.8e+07 |
| mosaic-sdf | class | 3.28e+08 |
| clay | tiny | 2.27e+08 |
| clay | small | 3.92e+08 |
| clay | medium | 6e+08 |
| clay | large | 8.53e+08 |
| clay | xl | 1.5e+09 |
| direct3d | paper | 7.295e+08 |
| direct3d | released | 1.07e+09 |
| craftsman3d | main | 5.47e+08 |
| 3dtopia-xl | image | 1e+09 |
| 3dtopia-xl | text | 1e+09 |
| dora | main | 1.916e+08 |
| dora | short | 1.916e+08 |
| hunyuan3d-2 | main | 1.1e+09 |
| triposg | main | 1.5e+09 |
| cod-vae | main | 1.87e+08 |
| step1x-3d | main | 1.3e+09 |
| step1x-3d | label | 1.3e+09 |
| hunyuan3d-2-1 | main | 3.05e+09 |
| partcrafter | base | 1.44e+09 |
| partcrafter | object | 1.44e+09 |
| partcrafter | scene | 1.44e+09 |
| partcrafter | released | 1.44e+09 |
| lattice | size-0-6b | 5.59e+08 |
| lattice | size-1-9b | 1.9e+09 |
| lattice | size-4-5b | 4.5e+09 |
| ziptok3d | main | 2.35e+07 |
| ziptok3d | no-inter-sup | 2.35e+07 |
| ziptok3d | no-iter | 2.35e+07 |
| ziptok3d | prefix-only | 3.93e+07 |
| wala | main | 9.56e+08 |
| wala | mv-rgb-4 | 9.56e+08 |
| wala | mv-depth-6 | 8.98e+08 |
| lagem | main | 4.998e+08 |
| lagem | shapenet | 1.252e+08 |
| hunyuan3d-omni | main | 3.051e+09 |
| seed3d | main | 1.5e+09 |
| sam3d | main | 1.8e+09 |
| trellis | xl-text | 2.048e+09 |
| trellis | b-text | 3.42e+08 |
| trellis | l-text | 1.131e+09 |
| trellis | l-image | 1.156e+09 |
| trellis2 | r1024 | 3.88e+09 |
| trellis2 | r512 | 3.88e+09 |
| trellis2 | r1536 | 3.88e+09 |
| direct3d-s2 | r1024 | 5.201e+08 |
| direct3d-s2 | r512 | 5.201e+08 |
| direct3d-s2 | r384 | 5.201e+08 |
| direct3d-s2 | r256 | 5.201e+08 |
| sparseflex | ours1024 | 1.788e+08 |
| sparc3d | ours1024 | 8.036e+07 |
| ultra3d | main | 1.837e+09 |
| textrix | main | 6.61e+08 |
| flux3d | main | 9.028e+08 |
| eva01 | main | 3.55e+09 |
| dvd | main | 4.109e+08 |
| dvd | text | 3.983e+08 |
| amodal3r | main | 1.357e+09 |
| midi | main | 1.682e+09 |
| earthcrafter | main | 3.3e+09 |
| omnipart | main | 1.067e+09 |
| dso | main | 5.555e+08 |
| voxhammer | main | 1.107e+09 |
| texgen | main | 7.779e+08 |
| diffsplat | main | 4.182e+07 |
| atlas-gaussians | objaverse | 1.42e+08 |
| splatflow | main | 5.49e+07 |
| ggs | main | 1.444e+06 |
| gaussiancube | main | 8.2e+07 |
| lrm | main | 4.514e+08 |
| lgm | main | 4.15e+08 |
| gs-lrm | main | 3.034e+08 |
| gs-lrm | obj512 | 3.034e+08 |
| gs-lrm | scene | 3.034e+08 |
| gs-lrm | scenehr | 3.034e+08 |
| long-lrm | main | 1.42e+08 |
| long-lrm | const-width | 1.98e+08 |
| long-lrm | merge-b1 | 1.98e+08 |
| long-lrm | merge-b17 | 8.6e+07 |
| sf3d | main | 5.5e+08 |
| instantmesh | main | 3.787e+08 |
| instantmesh | base | 3.134e+08 |
| cameractrl | main | 2.182e+08 |
| vd3d | main | 2.3e+08 |
| ac3d | main | 4.37e+07 |
| ac3d | all32 | 1.493e+08 |
| cameractrl2 | main | 3e+09 |
| gen3c | main | 7e+09 |
| cami2v | main | 2.61e+08 |
| uni3c | main | 9.5e+08 |
| epic | main | 2.6e+07 |
| cosmos | 7b | 7e+09 |
| cosmos | 14b | 1.4e+10 |
| hunyuanvideo | 720p | 1.3e+10 |
| hunyuanvideo | 540p | 1.3e+10 |
| wan | t2v-14b | 1.4e+10 |
| wan | t2v-1-3b | 1.3e+09 |
| matrix-game-2 | foundation | 1.8e+09 |
| genxd | main | 1.932e+09 |
| dynamiccity | carlasc | 4.47e+07 |
| puppet-master | main | 1.68e+09 |
| vggt | main | 1.2e+09 |
| gso | main | 1030 |
| diffit | in256 | 5.61e+08 |
| hdit | l4 | 5.57e+08 |
| hdit | m4 | 3.02e+08 |
| hdit | s4 | 1.39e+08 |
| mdt | xl2 | 7.423e+08 |
| mdt | s2 | 3.845e+07 |
| mdt | l2 | 5.07e+08 |
| maskdit | in256 | 7.301e+08 |
| maskdit | in512 | 7.301e+08 |
| tread | xl2 | 6.748e+08 |
| tread | l2 | 4.578e+08 |
| tread | b2 | 1.303e+08 |
| tread | s2 | 3.286e+07 |
| lightningdit | xl1 | 6.75e+08 |
| lightningdit | b1 | 1.306e+08 |
| lightningdit | l1 | 4.582e+08 |
| lightningdit | b10 | 1.03e+09 |
| lightningdit | b16 | 1.63e+09 |
| repa-e | f8d4 | 7.694e+08 |
| ddt | xl2 | 6.746e+08 |
| ddt | l2 | 4.576e+08 |
| ddt | b2 | 1.303e+08 |
| rae | xl | 8.39e+08 |
| rae | s | 1.964e+08 |
| rae | b | 2.941e+08 |
| rae | l | 6.215e+08 |
| dit-moe | s2-8e2a | 1.992e+08 |
| dit-moe | s2-16e2a | 3.691e+08 |
| dit-moe | b2-8e2a | 7.957e+08 |
| dit-moe | l2-8e2a | 2.824e+09 |
| dit-moe | xl2-8e2a | 4.168e+09 |
| dit-moe | g2-16e2a | 1.65e+10 |
| jit | b16 | 1.311e+08 |
| jit | b32 | 1.332e+08 |
| jit | b64 | 1.415e+08 |
| jit | l16 | 4.589e+08 |
| jit | l32 | 4.615e+08 |
| jit | h16 | 9.525e+08 |
| jit | h32 | 9.561e+08 |
| jit | g16 | 2.007e+09 |
| jit | g32 | 2.012e+09 |
| reg | b2 | 1.32e+08 |
| reg | l2 | 4.6e+08 |
| reg | xl2 | 6.77e+08 |
| meanflow | xl2 | 6.76e+08 |
| meanflow | l2 | 4.59e+08 |
| meanflow | m2 | 3.08e+08 |
| meanflow | b2 | 1.31e+08 |
| meanflow | b4 | 1.31e+08 |
| raev2 | xl | 8.39e+08 |
| u-dit | s | 5.205e+07 |
| u-dit | b | 2.044e+08 |
| u-dit | l | 8.102e+08 |
| nit | b | 1.31e+08 |
| nit | xl | 6.75e+08 |
| maetok | main | 1.76e+08 |
| pixelflow | c2i | 6.77e+08 |
| pixnerd | xl | 7e+08 |
| dip | xl | 6.31e+08 |
| pixeldit | b | 1.84e+08 |
| pixeldit | l | 5.69e+08 |
| pixeldit | xl | 7.97e+08 |
| sd-dit | xl2 | 7.406e+08 |
| fit | xl2 | 8.236e+08 |
| fit | b2 | 1.587e+08 |
| sana | sana-0.6b | 5.9e+08 |
| sana | sana-1.6b | 1.604e+09 |
| pixart-sigma | main | 6e+08 |
| hunyuan-dit | main | 1.5e+09 |
| flux-kontext | dev | 1.19e+10 |
| qwen-image | main | 2e+10 |
| zigma | cab | 2.141e+08 |
| zigma | b | 1.338e+08 |
| zigma | s | 3.13e+07 |
| zigma | l | 4.725e+08 |
| zigma | cas | 5.92e+07 |
| zigma | cal | 7.244e+08 |
| zigma | fhq | 1.338e+08 |
| dig | s2 | 3.31e+07 |
| dig | b2 | 1.308e+08 |
| dig | l2 | 4.65e+08 |
| dig | xl2 | 6.76e+08 |
| transfusion | s016 | 1.6e+08 |
| transfusion | s037 | 3.7e+08 |
| transfusion | s076 | 7.6e+08 |
| transfusion | s14 | 1.4e+09 |
| transfusion | 7b | 7e+09 |
| omnigen | main | 3.8e+09 |
| lumina-image-2 | main | 2.6e+09 |
| sana-1-5 | sana-1.5-4.8b | 4.8e+09 |
| sana-1-5 | sana-1.5-3.2b | 3.2e+09 |
| sana-1-5 | sana-1.5-2.4b | 2.4e+09 |
| sana-1-5 | sana-1.5-1.6b | 1.6e+09 |
| playground-v3 | main | 2.4e+10 |
| hidream-i1 | main | 1.7e+10 |
| dit-air | xxl | 2.8e+09 |
| bagel | main | 1.4e+10 |
| omnigen2 | main | 4e+09 |
| ominicontrol | main | 1.2e+10 |
| easycontrol | main | 1.5e+07 |
| ace | main | 6e+08 |
| seedvr | 7b | 8.24e+09 |
| seedvr | 3b | 3.392e+09 |
| ladd | d24 | 2e+09 |
| ladd | d38 | 8e+09 |
| sana-sprint | s16 | 1.6e+09 |
| sana-sprint | s06 | 6e+08 |
| shortcut-models | xl | 6.76e+08 |
| imm | s | 3.3e+07 |
| imm | b | 1.3e+08 |
| imm | l | 4.58e+08 |
| imm | xl | 6.75e+08 |
| allegro | main | 2.8e+09 |
| goku | 2b | 2e+09 |
| goku | 8b | 8e+09 |
| magi-1 | b24 | 2.4e+10 |
| magi-1 | b45 | 4.5e+09 |
| skyreels-v2 | df-14b | 1.4e+10 |
| skyreels-v2 | df-1-3b | 1.3e+09 |
| dit-3d | s4 | 3.28e+07 |
| dit-3d | b4 | 1.302e+08 |
| dit-3d | l4 | 5.79e+08 |
| dit-3d | xl4 | 6.747e+08 |
| make-an-audio-2 | main | 9.37e+08 |
| tangoflux | main | 5.15e+08 |
| mmaudio | s16 | 1.57e+08 |
| mmaudio | s44 | 1.57e+08 |
| mmaudio | m44 | 6.21e+08 |
| mmaudio | l44 | 1.03e+09 |
| diffrhythm | main | 1.257e+09 |
| ace-step | main | 3.5e+09 |
| e2-tts | main | 3.35e+08 |
| f5-tts | main | 3.358e+08 |
| ditto-tts | s | 4.189e+07 |
| ditto-tts | b | 1.516e+08 |
| ditto-tts | l | 5.08e+08 |
| ditto-tts | xl | 7.4e+08 |
| ditto-tts | multi | 7.904e+08 |
| rdt-1b | base | 1.2e+09 |
| rdt-1b | small | 1.66e+08 |
| pi0 | main | 3.3e+09 |
| dita | dita | 3.34e+08 |
| gr00t-n1 | base | 2.2e+09 |
| nwm | xl | 1e+09 |
| proteina | mfs | 2.08e+08 |
| proteina | mnotri | 1.91e+08 |
| proteina | m21 | 3.97e+08 |
| proteina | small | 5.9e+07 |
| adit | s | 3.2e+07 |
| adit | b | 1.3e+08 |
| adit | l | 4.5e+08 |
| llada | 8b | 8.02e+09 |
| llada | 1b | 1.49e+09 |
| iddpm | c128 | 1.2e+08 |
| iddpm | c64 | 3e+07 |
| iddpm | c96 | 6.8e+07 |
| iddpm | c192 | 2.7e+08 |
| redi | xl2 | 6.75e+08 |
| redi | l2 | 4.58e+08 |
| redi | b2 | 1.3e+08 |
| udt | s | 5.3e+07 |
| udt | b | 1.35e+08 |
| udt | m | 1.8e+08 |
| udt | l | 4.79e+08 |
| udt | xl | 7.07e+08 |
| udt | xxl | 9.35e+08 |
| adm | in256 | 5.54e+08 |
| adm | lsun256 | 5.52e+08 |
| adm | admu64 | 3.12e+08 |
| simple-diffusion | u256 | 2e+09 |
| simple-diffusion | u128 | 2e+09 |
| simple-diffusion | u512 | 2e+09 |
| u-repa | b | 1.997e+08 |
| u-repa | l | 6.866e+08 |
| u-repa | xl | 9.544e+08 |
| lsep | xl2 | 6.76e+08 |
| lsep | l2 | 4.59e+08 |
| lsep | b2 | 1.31e+08 |
