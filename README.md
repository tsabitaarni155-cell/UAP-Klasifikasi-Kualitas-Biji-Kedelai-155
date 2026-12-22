# Klasifikasi Kualitas Biji Kedelai Menggunakan CNN dan ResNet-18 Berbasis Web
Tsabita Arni Safitri Azzila • 202310370311155

Penyortiran visual memerlukan pengenalan kondisi biji. Aplikasi membandingkan dua model untuk mengenali satu biji utuh, belum matang, pecah, berbintik, atau rusak kulitnya.

## Dataset
[Lin dkk., Soybean Seeds V6](https://doi.org/10.17632/v6vzvfszj6.6) • [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) • [AgML](https://huggingface.co/datasets/Project-AgML/soybean_damage_classification). Contoh dikonversi ke PNG. Setelah audit piksel tersisa 5223 dari 5513 gambar. Latih 3656, validasi 783, uji 784.
![Distribusi](distribusi.png)

## Reproduksi
Jalankan notebook di Colab GPU. Seed 42, input 224 × 224, flip acak saat latihan, AdamW, LR awal 0.0003, batch 32, maksimum 20 epoch, patience 5. CNN empat blok dilatih dari awal. ResNet-18 disesuaikan dari ImageNet. Epoch dipilih berdasarkan Macro-F1 validasi.

## Hasil uji
| Model    |   Epoch |   Accuracy |   Precision |   Recall |   Macro_F1 |     Parameter |      MB |
|:---------|--------:|-----------:|------------:|---------:|-----------:|--------------:|--------:|
| CNN      | 19      |     0.8469 |      0.8529 |   0.8492 |     0.8466 |   390181 |  1.5719 |
| ResNet18 | 18      |     0.9375 |      0.9382 |   0.9367 |     0.9371 | 11179077 | 44.7957 |

Precision, recall dan F1 memakai rata-rata makro. MB menunjukkan ukuran berkas bobot.

- CNN paling sering salah mengenali Spotted sebagai Broken (29 dari 159 sampel Spotted).
- ResNet18 paling sering salah mengenali Broken sebagai Skin-damaged (11 dari 150 sampel Broken).
- Selisih Macro-F1 uji (ResNet-18 dikurangi CNN) sebesar +9.06 poin persentase. Nilai positif mendukung ResNet-18, nilai negatif mendukung CNN.

![Kurva](kurva.png)
![Matriks](matriks.png)
![Grad-CAM](gradcam.png)

Satu pembagian data belum mengukur variasi antarpercobaan. Prapelatihan berbeda sehingga hasil tidak mengisolasi efek arsitektur. Kinerja pada foto ponsel atau banyak biji sekaligus belum diketahui.

## Menjalankan web
Gunakan Python 3.12 pada Linux di folder proyek. Jalankan:

    python -m pip install -r requirements.txt
    python -m streamlit run app.py

Unggah foto satu biji atau pilih sampel. Bandingkan skor kedua model serta lokasi respons Grad-CAM.

## Demo
Belum diterbitkan. Tambahkan URL Streamlit setelah deployment.

## Publikasi Streamlit Community Cloud
Gunakan isi direktori ini sebagai root repositori termasuk ui/ dan .streamlit/. Pilih branch main, app.py dan Python 3.12. Dependensi CPU ditujukan untuk Linux x86-64. Untuk Windows/macOS gunakan versi torch dan torchvision yang sesuai platform tanpa akhiran +cpu. Notebook Colab merekam eksperimen asli. Bagian ekspor di notebook masih membuat aplikasi awal sehingga jangan menimpa app.py dan ui/ proyek ini saat mengulang eksperimen.

## Membaca hasil
Pada 784 gambar uji, ResNet-18 benar 735 kali, CNN 664 kali. Peningkatan 71 prediksi benar dibayar dengan ukuran bobot sekitar 28,5 kali lebih besar. Untuk menilai kesalahan, buka matriks dan baca baris aktual menuju kolom prediksi. Grad-CAM menyorot dukungan visual untuk kelas teratas. Persentase softmax belum dikalibrasi. Foto diproses di server dalam sesi Streamlit tanpa penulisan ke disk oleh aplikasi.

## Antarmuka
Polong menggunakan komponen HTML/CSS/JavaScript lokal. GSAP menangani transisi, Three.js menampilkan ilustrasi biji interaktif bila WebGL tersedia. Untuk membangun ulang scene.js dari sumber, jalankan npm install --no-save three@0.188.0 esbuild@0.28.2 lalu npx esbuild ui/seed.js --bundle --minify --format=esm --outfile=ui/scene.js. Deployment tidak perlu Node. Font Manrope dan Instrument Serif (OFL), Three.js (MIT) serta GSAP (https://gsap.com/standard-license/) disertakan. Ilustrasi sampul dibuat dengan AI dan tidak dipakai dalam eksperimen. Sampel adalah gambar data uji Lin dkk. yang dikonversi ke PNG.
