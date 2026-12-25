# Crop Doctor model (FC45DHLPD dataset)

Dataset: **15 Crop and 45 Disease and Healthy Leaf Plant Disease dataset (FC45DHLPD)**, Jain A. K. et al., MNIT Jaipur,
Mendeley Data, DOI 10.17632/ph9g2cfxwm.1, licence **CC BY 4.0** (credit it in your slides and README).
Crops: groundnut, cotton, wheat, maize, rice, sugarcane, tomato, potato, chilli, grape, citrus, papaya, cashew, cassava, soybean. No cumin.

## 1. Get the data into Colab: two ways

### Way B (fastest if your upload is slow): no upload at all
Colab has a very fast internet connection, so it downloads the dataset itself.
1. On the Mendeley page, right-click **Download All → Copy link address**.
2. In the notebook run Way B (cells B1 to B3) and paste the link. Upload the small file `prepare_dataset.py` to Colab first (6 KB).

### Way A: shrink on your PC, then upload to Google Drive
The download is about 4 GB. This script shrinks every photo to 256 px, keeps at most 1500 photos per class and renames the
45 folders to a clean `Crop___Problem` form.

```powershell
pip install pillow
python ml\prepare_dataset.py "C:\data\15 Crop 45 Disease and Healthy Leaf dataset" "C:\data\fc45_small"
```
It prints the photos per class and creates `C:\data\fc45_small.zip`. Upload it to **Google Drive** (My Drive, top level).

**Upload too slow?** Make a smaller zip (about a quarter of the size) and upload that instead:
```powershell
python ml\prepare_dataset.py "C:\data\15 Crop 45 Disease and Healthy Leaf dataset" "C:\data\fc45_small" --max-per-class 600 --max-side 224
```

## 2. Train in Google Colab
1. Open `ml/crop_doctor_colab.ipynb` in Colab (File → Upload notebook), set the runtime to **T4 GPU**.
2. Run the cells top to bottom (Way A or Way B for the data, then the rest).
3. The last export cell downloads `crop_doctor_model.zip`.

## 3. Put the model on the website
Unzip `crop_doctor_model.zip` into `public/models/crop-doctor/` so these exist:

```
public/models/crop-doctor/model.json
public/models/crop-doctor/group1-shard1of?.bin   (one or more .bin files)
public/models/crop-doctor/labels.json
```
Then `npm install @tensorflow/tfjs`, build and push as usual.

Until these files exist, Crop Doctor keeps the old demo behaviour (a fixed sample answer).
Once `labels.json` is found, the dashboard uses the real model automatically.

## How the website uses the result
* Groundnut, cotton, wheat, potato and the tomato/maize classes with hand-written advice show Gujarati, Hindi and English
  treatment steps (`src/data/leafDiseases.ts`). All other classes show the class name plus general advice
  ("remove affected leaves, spray as per label, confirm with KVK"). To give a problem its own advice, add an entry to `LEAF_DISEASES`.
* Below 60% confidence the page says "not sure" instead of guessing.
