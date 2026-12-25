"""
Prepare the FC45DHLPD dataset (Mendeley, 15 crops / 45 classes) for training.

Run this on YOUR computer (Windows). It
  1. renames the 45 class folders to a clean "Crop___Problem" form,
  2. shrinks every photo to at most 256 px on the long side (4 GB becomes a few hundred MB),
  3. keeps at most MAX_PER_CLASS photos per class (so big classes do not drown small ones),
  4. writes  fc45_small.zip  (class folders at the top level). Upload that zip to Google Drive.

Usage (PowerShell):
    pip install pillow
    python prepare_dataset.py "C:\\data\\15 Crop 45 Disease and Healthy Leaf dataset" "C:\\data\\fc45_small"

Options:
    --max-per-class 600   keep fewer photos per class (smaller zip, faster upload; default 1500)
    --max-side 224        shrink photos more (default 256)
    --no-zip              do not make the zip (used inside Colab)
"""
import argparse
import os
import random
import shutil
from pathlib import Path

from PIL import Image, ImageFile

ImageFile.LOAD_TRUNCATED_IMAGES = True

MAX_SIDE = 256
MAX_PER_CLASS = 1500
IMAGE_EXT = {'.jpg', '.jpeg', '.png', '.bmp', '.webp', '.jfif'}

# original folder name -> clean class name used by the model and the website ("Crop___Problem")
CLASS_MAP = {
    'Cashew leaf miner': 'Cashew___Leaf_miner',
    'Cashew red rust': 'Cashew___Red_rust',
    'healthy_cashew': 'Cashew___healthy',
    'Cassava brown spot': 'Cassava___Brown_spot',
    'Cassava mosaic': 'Cassava___Mosaic',
    'healthy_cassava': 'Cassava___healthy',
    'Chili Healthy Leaf': 'Chilli___healthy',
    'Chilli Nutrition Deficiency': 'Chilli___Nutrition_deficiency',
    'Chilli White spot': 'Chilli___White_spot',
    'Citrus Black spot': 'Citrus___Black_spot',
    'Citrus canker': 'Citrus___Canker',
    'Citrus Healthy': 'Citrus___healthy',
    'Cotton Bacterial Blight': 'Cotton___Bacterial_blight',
    'Cotton Curl Virus': 'Cotton___Leaf_curl_virus',
    'Cotton Healthy Leaf': 'Cotton___healthy',
    'Grape___Black_rot': 'Grape___Black_rot',
    'Grape___healthy': 'Grape___healthy',
    'Grape___Leaf_blight': 'Grape___Leaf_blight',
    'Groundnut healthy leaf': 'Groundnut___healthy',
    'Groundnut late leaf spot': 'Groundnut___Late_leaf_spot',
    'Groundnut nutrition deficiency': 'Groundnut___Nutrition_deficiency',
    'healthy_maize': 'Maize___healthy',
    'Maize leaf spot': 'Maize___Leaf_spot',
    'Maize streak virus': 'Maize___Streak_virus',
    'Papaya BacterialSpot': 'Papaya___Bacterial_spot',
    'Papaya Healthy': 'Papaya___healthy',
    'Papaya RingSpot': 'Papaya___Ring_spot',
    'Potato Early_Blight': 'Potato___Early_blight',
    'Potato Healthy': 'Potato___healthy',
    'Potato Late_Blight': 'Potato___Late_blight',
    'Rice___Brown_Spot': 'Rice___Brown_spot',
    'Rice___Healthy': 'Rice___healthy',
    'Rice___Leaf_Blast': 'Rice___Leaf_blast',
    'Soyabean Caterpillar': 'Soybean___Caterpillar',
    'Soyabean Diabrotica speciosa': 'Soybean___Diabrotica_speciosa',
    'Soyabean Healthy': 'Soybean___healthy',
    'Sugarcane Brown Spot': 'Sugarcane___Brown_spot',
    'Sugarcane Grassy shoot': 'Sugarcane___Grassy_shoot',
    'Sugarcane Healthy Leaves': 'Sugarcane___healthy',
    'healthy_tomato': 'Tomato___healthy',
    'leaf blight_tomato': 'Tomato___Leaf_blight',
    'septoria leaf spot_tomato': 'Tomato___Septoria_leaf_spot',
    'Wheat___Brown_Rust': 'Wheat___Brown_rust',
    'Wheat___Healthy': 'Wheat___healthy',
    'Wheat___Yellow_Rust': 'Wheat___Yellow_rust',
}


def find_class_root(src: Path) -> Path:
    """Search the folder tree for the directory that holds the class folders (needs at least 10 known names)."""
    known = set(CLASS_MAP)
    best, best_hits = None, 0
    for dirpath, dirnames, _ in os.walk(src):
        hits = len(known & set(dirnames))
        if hits > best_hits:
            best, best_hits = Path(dirpath), hits
    if best is None or best_hits < 10:
        raise SystemExit(f'Could not find the class folders under {src}. Point to the folder that contains "Cashew leaf miner" etc.')
    return best


def main(src_arg: str, out_arg: str, max_per_class: int, max_side: int, make_zip: bool) -> None:
    random.seed(42)
    root = find_class_root(Path(src_arg))
    out = Path(out_arg)
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)

    unknown = sorted({p.name for p in root.iterdir() if p.is_dir()} - set(CLASS_MAP))
    missing = sorted(set(CLASS_MAP) - {p.name for p in root.iterdir() if p.is_dir()})
    if unknown:
        print('WARNING folders not in the map (skipped):', unknown)
    if missing:
        print('WARNING expected folders not found:', missing)

    print(f'{"class":38s} {"found":>6s} {"kept":>6s} {"bad":>4s}')
    total = 0
    for folder_name, clean in sorted(CLASS_MAP.items(), key=lambda kv: kv[1]):
        folder = root / folder_name
        if not folder.is_dir():
            continue
        files = [p for p in folder.rglob('*') if p.is_file() and p.suffix.lower() in IMAGE_EXT]
        random.shuffle(files)
        dest = out / clean
        dest.mkdir()
        kept = bad = 0
        for p in files:
            if kept >= max_per_class:
                break
            try:
                with Image.open(p) as im:
                    im = im.convert('RGB')
                    im.thumbnail((max_side, max_side))
                    im.save(dest / f'{kept:05d}.jpg', 'JPEG', quality=90)
                kept += 1
            except Exception:
                bad += 1
        total += kept
        flag = '   <-- few photos' if kept < 100 else ''
        print(f'{clean:38s} {len(files):6d} {kept:6d} {bad:4d}{flag}')

    print(f'\nDone. {total} photos in {len(list(out.iterdir()))} classes.')
    if make_zip:
        zip_path = shutil.make_archive(str(out.parent / 'fc45_small'), 'zip', root_dir=out)
        print(f'Zip size: {os.path.getsize(zip_path) / 1e6:.0f} MB')
        print('Upload this file to Google Drive:', zip_path)


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description='Shrink and rename the FC45DHLPD dataset')
    ap.add_argument('source')
    ap.add_argument('output')
    ap.add_argument('--max-per-class', type=int, default=MAX_PER_CLASS)
    ap.add_argument('--max-side', type=int, default=MAX_SIDE)
    ap.add_argument('--no-zip', action='store_true')
    a = ap.parse_args()
    main(a.source, a.output, a.max_per_class, a.max_side, not a.no_zip)
