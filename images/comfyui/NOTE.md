# Using your own ComfyUI workflow

scenedesk drives ComfyUI through its HTTP API. It ships two plain SDXL workflows (`workflows/txt2img.json` and
`workflows/img2img.json`) that expect a checkpoint called `sd_xl_base_1.0.safetensors`. Most people will want
their own model and nodes instead:

1. Build the workflow in ComfyUI and check that it makes a good picture.
2. Give the nodes scenedesk fills these titles (right-click a node → Title):
   - `scenedesk:prompt`: the positive text node (its `text` input);
   - `scenedesk:negative`: the negative text node (optional);
   - `scenedesk:seed`: the sampler (its `seed` or `noise_seed` input);
   - `scenedesk:size`: the empty latent (`width`, `height`), for text-to-image;
   - `scenedesk:reference`: a Load Image node, for image-to-image;
   - `scenedesk:output`: the Save Image node whose pictures scenedesk takes.
3. Export it with **Workflow → Export (API)** and point the configuration at it:

```json
{ "providers": { "comfyui": { "url": "http://127.0.0.1:8188", "txt2img": "/path/to/my-txt2img.json", "img2img": "/path/to/my-img2img.json" } } }
```

The model's licence decides what you may do with its pictures; scenedesk records "local model: check its licence"
with each one.
