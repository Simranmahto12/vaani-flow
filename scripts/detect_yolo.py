import json
import sys
from pathlib import Path
from ultralytics import YOLO

if len(sys.argv) < 2:
    print(json.dumps([]))
    sys.exit(0)

image_path = sys.argv[1]
base_weights = Path('/Users/saketanand/Documents/PROJECTS 2/wisprflow/vaani-flow-app/runs/detect/vaaniflow_grocery/weights')
best_pt = base_weights / 'best.pt'
last_pt = base_weights / 'last.pt'

weights = best_pt if best_pt.exists() else last_pt
if not weights.exists():
    print(json.dumps([]))
    sys.exit(0)

model = YOLO(str(weights))
preds = model.predict(source=image_path, conf=0.25, verbose=False)

detections = []
for r in preds:
    names = r.names
    for box in r.boxes:
        cls_id = int(box.cls[0])
        conf = float(box.conf[0])
        detections.append({
            'label': names.get(cls_id, str(cls_id)),
            'confidence': round(conf, 3),
        })

print(json.dumps(detections))
