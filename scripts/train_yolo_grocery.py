from pathlib import Path
import yaml
from ultralytics import YOLO

DATASET_DIR = Path('/Users/saketanand/Documents/PROJECTS 2/wisprflow/dataset')
ORIG_YAML = DATASET_DIR / 'data.yaml'
TRAIN_YAML = DATASET_DIR / 'data_abs.yaml'

with open(ORIG_YAML, 'r', encoding='utf-8') as f:
    cfg = yaml.safe_load(f)

cfg['path'] = str(DATASET_DIR)
cfg['train'] = 'train/images'
cfg['val'] = 'valid/images'
cfg['test'] = 'test/images'

with open(TRAIN_YAML, 'w', encoding='utf-8') as f:
    yaml.safe_dump(cfg, f, sort_keys=False, allow_unicode=True)

print(f'Prepared {TRAIN_YAML} with {cfg.get("nc")} classes.')

model = YOLO('yolov8s.pt')
results = model.train(
    data=str(TRAIN_YAML),
    epochs=20,
    imgsz=640,
    batch=16,
    device='mps',
    patience=5,
    project='/Users/saketanand/Documents/PROJECTS 2/wisprflow/vaani-flow-app/runs/detect',
    name='vaaniflow_grocery',
    exist_ok=True,
    workers=4,
)
print('Training finished:', results)
