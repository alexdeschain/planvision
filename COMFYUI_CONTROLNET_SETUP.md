# Установка ControlNet на ComfyUI сервер

## Информация о сервере
- URL: `http://38.128.233.57:8188`
- Credentials: `admin / 308WjuK0rTGY+MDi2KPP3CfGScU=`

## Способ 1: Через ComfyUI Manager (рекомендуется)

### Шаг 1: Установка ComfyUI Manager (если еще не установлен)

SSH на сервер и выполните:

```bash
# Перейдите в директорию ComfyUI
cd /path/to/ComfyUI/custom_nodes

# Клонируйте ComfyUI Manager
git clone https://github.com/ltdrdata/ComfyUI-Manager.git

# Перезапустите ComfyUI
# (команда зависит от того, как запущен ComfyUI - systemd, docker, screen, etc.)
```

### Шаг 2: Установка ControlNet через Manager

1. Откройте браузер: `http://38.128.233.57:8188`
2. В интерфейсе ComfyUI найдите кнопку **Manager** (обычно в верхнем меню)
3. Выберите **Install Custom Nodes**
4. Найдите в списке: **ComfyUI-Advanced-ControlNet**
5. Нажмите **Install**
6. Перезапустите ComfyUI

### Шаг 3: Скачивание ControlNet моделей

После установки custom node нужны модели:

```bash
# Перейдите в директорию models
cd /path/to/ComfyUI/models/controlnet

# Скачайте ControlNet модели для FLUX
# Вариант 1: Canny (контуры)
wget https://huggingface.co/InstantX/FLUX.1-dev-Controlnet-Canny/resolve/main/diffusion_pytorch_model.safetensors -O flux_canny.safetensors

# Вариант 2: Depth (глубина)
wget https://huggingface.co/InstantX/FLUX.1-dev-Controlnet-Depth/resolve/main/diffusion_pytorch_model.safetensors -O flux_depth.safetensors

# Вариант 3: Union Pro Max (универсальный, рекомендуется)
wget https://huggingface.co/InstantX/FLUX.1-dev-Controlnet-Union-Pro-Max/resolve/main/diffusion_pytorch_model.safetensors -O flux_union.safetensors
```

**Примечание:** Модели весят ~3-5GB каждая, скачивание займет время.

### Альтернатива: Использовать huggingface-cli

```bash
# Установите huggingface-cli (если еще нет)
pip install huggingface-hub[cli]

# Скачайте модель
huggingface-cli download InstantX/FLUX.1-dev-Controlnet-Canny --local-dir /path/to/ComfyUI/models/controlnet/
```

---

## Способ 2: Ручная установка (без Manager)

### Шаг 1: Установка Custom Node

```bash
# SSH на сервер
ssh user@38.128.233.57

# Перейдите в custom_nodes
cd /path/to/ComfyUI/custom_nodes

# Клонируйте репозиторий ControlNet
git clone https://github.com/Fannovel16/comfyui_controlnet_aux.git

# Установите зависимости
cd comfyui_controlnet_aux
pip install -r requirements.txt

# Перезапустите ComfyUI
```

### Шаг 2: Альтернативный ControlNet node

Если первый не работает, попробуйте:

```bash
cd /path/to/ComfyUI/custom_nodes
git clone https://github.com/kohya-ss/ControlNet-LLLite-ComfyUI.git
cd ControlNet-LLLite-ComfyUI
pip install -r requirements.txt
```

---

## Проверка установки

### Через веб-интерфейс ComfyUI:

1. Откройте `http://38.128.233.57:8188`
2. Правый клик → **Add Node**
3. Проверьте наличие категории **ControlNet**
4. Должны появиться ноды:
   - `Load ControlNet Model`
   - `Apply ControlNet`
   - `ControlNet Preprocessor` (опционально)

### Через API:

```bash
# Получите список доступных custom nodes
curl http://38.128.233.57:8188/object_info

# Проверьте наличие ControlNet в ответе (ищите "ControlNetLoader")
```

---

## Пример workflow с ControlNet для Planus

После установки, вот базовый workflow JSON:

```json
{
  "1": {
    "inputs": {
      "ckpt_name": "flux1-dev.safetensors"
    },
    "class_type": "CheckpointLoaderSimple"
  },
  "2": {
    "inputs": {
      "control_net_name": "flux_canny.safetensors"
    },
    "class_type": "ControlNetLoader"
  },
  "3": {
    "inputs": {
      "image": "path/to/floorplan_canny.png",
      "upload": "image"
    },
    "class_type": "LoadImage"
  },
  "4": {
    "inputs": {
      "strength": 1.0,
      "start_percent": 0.0,
      "end_percent": 1.0,
      "positive": ["5", 0],
      "negative": ["6", 0],
      "control_net": ["2", 0],
      "image": ["3", 0]
    },
    "class_type": "ControlNetApply"
  },
  "5": {
    "inputs": {
      "text": "modern interior design, top-down view, photorealistic, 8k",
      "clip": ["1", 1]
    },
    "class_type": "CLIPTextEncode"
  },
  "6": {
    "inputs": {
      "text": "blurry, low quality, distorted",
      "clip": ["1", 1]
    },
    "class_type": "CLIPTextEncode"
  },
  "7": {
    "inputs": {
      "seed": 42,
      "steps": 20,
      "cfg": 7.5,
      "sampler_name": "euler",
      "scheduler": "normal",
      "denoise": 1.0,
      "model": ["1", 0],
      "positive": ["4", 0],
      "negative": ["6", 0],
      "latent_image": ["8", 0]
    },
    "class_type": "KSampler"
  },
  "8": {
    "inputs": {
      "width": 1024,
      "height": 1024,
      "batch_size": 1
    },
    "class_type": "EmptyLatentImage"
  },
  "9": {
    "inputs": {
      "samples": ["7", 0],
      "vae": ["1", 2]
    },
    "class_type": "VAEDecode"
  },
  "10": {
    "inputs": {
      "filename_prefix": "planus_",
      "images": ["9", 0]
    },
    "class_type": "SaveImage"
  }
}
```

---

## Troubleshooting

### Проблема: "ControlNetLoader not found"

**Решение:**
```bash
# Убедитесь, что custom node установлен
ls /path/to/ComfyUI/custom_nodes | grep -i control

# Проверьте логи ComfyUI при запуске
tail -f /path/to/ComfyUI/comfyui.log
```

### Проблема: "Model not found"

**Решение:**
```bash
# Проверьте наличие моделей
ls -lh /path/to/ComfyUI/models/controlnet/

# Убедитесь, что файлы .safetensors скачались полностью
# (не должны быть 0 байт или обрываться на середине)
```

### Проблема: Out of memory при загрузке ControlNet

**Решение:**
- Используйте более легкую модель (Canny вместо Union Pro Max)
- Проверьте VRAM: `nvidia-smi` (если GPU)
- Уменьшите batch size или resolution

---

## После установки

1. **Обновите .env.local:**
   ```bash
   ENABLE_CONTROLNET=true
   ```

2. **Тестовый запрос через Planus:**
   ```bash
   npm run dev
   # Загрузите тестовый план через UI
   ```

3. **Если не работает:**
   - Проверьте доступность: `curl http://38.128.233.57:8188`
   - Проверьте авторизацию
   - Откройте браузер и убедитесь, что в UI есть ControlNet ноды

---

## Команды для пользователя

```bash
# 1. SSH на сервер
ssh user@38.128.233.57

# 2. Найдите путь к ComfyUI
find / -name "ComfyUI" -type d 2>/dev/null

# 3. Перейдите в директорию (замените путь)
cd /path/to/ComfyUI

# 4. Установите Manager
cd custom_nodes
git clone https://github.com/ltdrdata/ComfyUI-Manager.git

# 5. Перезапустите ComfyUI (команда зависит от вашей конфигурации)
# Например, если это systemd:
sudo systemctl restart comfyui

# Или если это docker:
docker restart comfyui-container

# Или если это screen/tmux session:
# Найдите процесс и перезапустите вручную
```

---

## Альтернатива: Использовать Replicate для ControlNet

Если установка на сервер сложна, можем использовать **гибридный подход:**

1. **Replicate ControlNet** - для точных визуализаций с сохранением структуры (платно, ~$0.05/изображение)
2. **ComfyUI Flux Klein** - для быстрой генерации дополнительных стилей без строгого контроля

Это даст нам:
- ✅ Точность структуры (через Replicate)
- ✅ Скорость стилизации (через ваш ComfyUI)
- ✅ Экономию на объёме (9 изображений: 3 через Replicate, 6 через ComfyUI = ~$0.15+бесплатно)

**Реализация в коде:**
```typescript
// lib/pipeline.ts
if (requiresPreciseStructure(viewType)) {
  // Используем Replicate ControlNet для top/iso/persp
  return await replicateControlNet(params);
} else {
  // Используем ComfyUI для дополнительных стилизаций
  return await comfyuiGenerate(params);
}
```

---

## Нужна помощь?

Пришлите вывод команд:
```bash
# 1. Версия ComfyUI
cd /path/to/ComfyUI && git log -1 --oneline

# 2. Список custom nodes
ls custom_nodes/

# 3. GPU info (если есть)
nvidia-smi

# 4. Доступные модели
ls models/checkpoints/
ls models/controlnet/
```
