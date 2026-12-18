/**
 * SIMATA — Katalog Resmi Instrumen PKG (Penilaian Kinerja Guru Madrasah)
 * Sumber: Keputusan Direktur Jenderal Pendidikan Islam Nomor 1843 Tahun 2021
 * Diekstrak 100% sesuai workbook PKG_MASTER_Juknis_1843.
 */

const PRIMARY_INSTRUMENTS = {
  "GURU_MAPEL": {
    "code": "GURU_MAPEL",
    "sheet": "INS GR",
    "label": "Guru Kelas / Mata Pelajaran",
    "short_label": "Guru Mapel",
    "max_score": 56,
    "competencies": [
      {
        "number": 1,
        "code": "A",
        "domain": "PEDAGOGIK",
        "title": "Mengenal karakteristik peserta didik",
        "indicators": [
          {
            "no": 1,
            "id": "K1_1",
            "text": "Guru dapat mengidentifikasi karakteristik belajar setiap peserta didik di kelasnya",
            "evidences": [
              "Dokumen hasil penilaian harian terakhir peserta didik",
              "Dokumen supervisi akademik pelaksanaan pembelajaran/ observasi pelaksanaan pembelajaran",
              "Daftar catatan harian guru.",
              "Hasil wawancara dengan guru"
            ]
          },
          {
            "no": 2,
            "id": "K1_2",
            "text": "Guru memastikan bahwa semua peserta didik (termasuk di dalamnya peserta didik dengan kelainan fisik dan kemampuan belajar yang berbeda) mendapatkan kesempatan yang sama untuk berpartisipasi aktif dalam kegiatan pembelajaran.",
            "evidences": [
              "Dokumen daftar hadir terakhir peserta didik",
              "Dokumen supervisi akademik pelaksanaan pembelajaran/ observasi pelaksanaan pembelajaran",
              "Daftar catatan harian guru.",
              "Hasil wawancara dengan guru"
            ]
          },
          {
            "no": 3,
            "id": "K1_3",
            "text": "Guru mencoba mengetahui penyebab penyimpangan perilaku peserta didik untuk mencegah agar perilaku tersebut tidak merugikan peserta didik lainnya",
            "evidences": [
              "Dokumen daftar hadir terakhir peserta didik",
              "Dokumen supervisi akademik pelaksanaan pembelajaran/ observasi pelaksanaan pembelajaran",
              "Daftar catatan harian guru.",
              "Hasil wawancara dengan guru"
            ]
          }
        ]
      },
      {
        "number": 2,
        "code": "B",
        "domain": "PEDAGOGIK",
        "title": "Menguasai teori belajar dan prinsip-prinsip pembelajaran yang mendidik",
        "indicators": [
          {
            "no": 1,
            "id": "K2_1",
            "text": "Guru memberi kesempatan kepada peserta didik untuk menguasai materi pembelajaran sesuai usia dan kemampuan belajarnya melalui pengaturan proses pembelajaran dan aktivitas yang bervariasi.",
            "evidences": [
              "Dokumen telaah RPP",
              "Daftar catatan harian guru",
              "Dokumen supervisi akademik pelaksanaan pembelajaran/ observasi pelaksanaan pembelajaran",
              "Program remedial dan pengayaan"
            ]
          },
          {
            "no": 2,
            "id": "K2_2",
            "text": "Guru selalu memastikan tingkat pemahaman peserta didik terhadap materi pembelajaran tertentu dan menyesuaikan aktivitas pembelajaran berikutnya berdasarkan tingkat pemahaman tersebut",
            "evidences": [
              "Dokumen telaah RPP",
              "Dokumen supervisi pelaksanaan pembelajaran",
              "Program remedial dan pengayaan",
              "Daya serap peserta didik setiap KD"
            ]
          },
          {
            "no": 3,
            "id": "K2_3",
            "text": "Guru dapat menjelaskan alasan pelaksanaan kegiatan/aktivitas yang dilakukannya, baik yang sesuai maupun yang berbeda dengan rencana, terkait keberhasilan/ kekurangberhasilan pembelajaran.",
            "evidences": [
              "Dokumen telaah RPP",
              "Dokumen supervisi pelaksanaan pembelajaran",
              "Program remedial dan pengayaan",
              "Daya serap peserta didik setiap KD"
            ]
          },
          {
            "no": 4,
            "id": "K2_4",
            "text": "Guru menggunakan berbagai teknik untuk memotiviasi kemauan belajar peserta didik",
            "evidences": [
              "Dokumen hasil telaah RPP/ telaah RPP",
              "Hasil supervisi pelaksanaan pembelajaran",
              "Wawancara dengan peserta didik"
            ]
          },
          {
            "no": 5,
            "id": "K2_5",
            "text": "Guru merencanakan kegiatan pembelajaran yang saling terkait satu sama lain, dengan memperhatikan tujuan pembelajaran maupun proses belajar peserta didik.",
            "evidences": [
              "Dokumen hasil telaah RPP/telaah RPP",
              "Daftar hasil supervisi pelaksanaan pembelajaran"
            ]
          },
          {
            "no": 6,
            "id": "K2_6",
            "text": "Guru memperhatikan respon peserta didik yang belum/kurang memahami materi pembelajaran yang diajarkan dan menggunakannya untuk memperbaiki rancangan pembelajaran berikutnya",
            "evidences": [
              "Dokumen hasil telaah RPP",
              "Daftar hasil supervisi pelaksanaan pembelajaran",
              "Program remedial dan pengayaan",
              "Daya serap peserta didik"
            ]
          }
        ]
      },
      {
        "number": 3,
        "code": "C",
        "domain": "PEDAGOGIK",
        "title": "Pengembangan kurikulum",
        "indicators": [
          {
            "no": 1,
            "id": "K3_1",
            "text": "Guru dapat menyusun/menggunakan silabus yang sesuai dengan kurikulum",
            "evidences": [
              "Dokumen Silabus terbaru",
              "Analisis KI dan KD"
            ]
          },
          {
            "no": 2,
            "id": "K3_2",
            "text": "Guru merancang rencana pembelajaran yang sesuai dengan silabus.",
            "evidences": [
              "Dokumen RPP terbaru",
              "Dokumen silabus"
            ]
          },
          {
            "no": 3,
            "id": "K3_3",
            "text": "Guru mengembangkan materi pembelajaran untuk mencapai kompetensi dasar.",
            "evidences": [
              "Dokumen RPP terbaru",
              "KI dan KD sesuai mata pelajaran"
            ]
          },
          {
            "no": 4,
            "id": "K3_4",
            "text": "Guru mengikuti urutan materi pembelajaran dengan memperhatikan tujuan pembelajaran",
            "evidences": [
              "Dokumen RPP",
              "KI-KD sesduai mata pelajaran"
            ]
          },
          {
            "no": 5,
            "id": "K3_5",
            "text": "Guru memilih materi pembelajaran yang: a) sesuai dengan tujuan pembelajaran, b) tepat dan mutakhir, c) sesuai dengan usia dan tingkat kemampuan belajar peserta didik, d) dapat dilaksanakan di kelas dan e) sesuai dengan konteks kehidupan sehari-hari peserta didik.",
            "evidences": [
              "Dokumen RPP",
              "KI-KD sesduai mata pelajaran"
            ]
          }
        ]
      },
      {
        "number": 4,
        "code": "D",
        "domain": "PEDAGOGIK",
        "title": "Kegiatan pembelajaran yang mendidik",
        "indicators": [
          {
            "no": 1,
            "id": "K4_1",
            "text": "Guru melaksanakan aktivitas pembelajaran sesuai dengan rancangan yang telah disusun secara lengkap (termasuk pemberian informasi baru) yang mengindikasikan bahwa guru mengerti tentang tujuannya.",
            "evidences": [
              "Dokumen RPP",
              "Dokumen supervisi akademik pelaksanaan pembelajaran"
            ]
          },
          {
            "no": 2,
            "id": "K4_2",
            "text": "Guru melaksanakan aktivitas pembelajaran yang bertujuan untuk membantu proses belajar peserta didik, bukan untuk menguji sehingga membuat peserta didik merasa tertekan.",
            "evidences": [
              "Dokumen supervisi akademik pelaksanaan pembelajaran ( fokus kepada proses belajar peserta didik )"
            ]
          },
          {
            "no": 3,
            "id": "K4_3",
            "text": "Guru menyikapi kesalahan yang dilakukan peserta didik sebagai tahapan proses pembelajaran, bukan semata-mata kesalahan yang harus dikoreksi. Misalnya: dengan mengetahui terlebih dahulu peserta didik lain yang setuju/tidak setuju dengan jawaban tersebut, sebelum memberikan penjelasan tentang jawaban yang benar",
            "evidences": [
              "Dokumen supervisi akademik pelaksanaan pembelajaran ( fokus kepada tahapan pembelajaran )",
              "Atau melalui pengamatan di kelas dalam pelaksanaan pembelajaran"
            ]
          },
          {
            "no": 4,
            "id": "K4_4",
            "text": "Guru melaksanakan kegiatan pembelajaran sesuai isi kurikulum dan mengkaitkannya dengan konteks kehidupan sehari-hari peserta didik.",
            "evidences": [
              "Dokumen supervisi akademik pelaksanaan pembelajaran ( fokus kepada materi pokok yang disampaikan ).",
              "KI dan KD mapel",
              "RPP ( fokus kepada materi pokok )",
              "Atau melalui pengamatan di kelas dalam pelaksanaan pembelajaran"
            ]
          },
          {
            "no": 5,
            "id": "K4_5",
            "text": "Guru melakukan aktivitas pembelajaran secara bervariasi dengan mempertimbangkan waktu, kondisi kelas, usia dan tingkat kemampuan belajar dan mempertahankan perhatian peserta didik.",
            "evidences": [
              "Dokumen supervisi akademik pelaksanaan pembelajaran ( fokus kepada metode pembelajaran, penggunaan alokasi waktu )",
              "Dokumen RPP ( fokus kepada metode pembelajaran )",
              "Atau melalui pengamatan di kelas dalam pelaksanaan pembelajaran"
            ]
          },
          {
            "no": 6,
            "id": "K4_6",
            "text": "Guru mengelola kelas dengan efektif tanpa mendominasi atau sibuk dengan kegiatannya sendiri agar semua waktu peserta dapat dimanfaatkan secara produktif.",
            "evidences": [
              "Dokumen supervisi akademik pelaksanaan pembelajaran ( fokus kepada teknik pembelajaran dan pemanfaatan alokasi waktu ).",
              "Atau mengamati pelaksanaan pembelajaran",
              "Atau melalui pengamatan di kelas dalam pelaksanaan pembelajaran"
            ]
          },
          {
            "no": 7,
            "id": "K4_7",
            "text": "Guru memberikan banyak kesempatan kepada peserta didik untuk bertanya, mempraktikkan dan berinteraksi dengan peserta didik lain",
            "evidences": [
              "Dokumen supervisi akademik pelaksanaan pembelajaran ( fokus kepada teknik pembelajaran dan komunikasi guru dengan peserta didik )",
              "Atau melalui pengamatan di kelas dalam pelaksanaan pembelajaran"
            ]
          },
          {
            "no": 8,
            "id": "K4_8",
            "text": "Guru mengatur pelaksanaan aktivitas pembelajaran secara sistematis untuk membantu proses belajar peserta didik. Sebagai contoh: guru menambah informasi baru setelah mengevaluasi pemahaman peserta didik terhadap materi sebelumnya",
            "evidences": [
              "Dokumen supervisi akademik pelaksanaan pembelajaran ( fokus kepada komunikasi guru dengan peserta didik )",
              "Atau melalui pengamatan di kelas dalam pelaksanaan pembelajaran"
            ]
          },
          {
            "no": 9,
            "id": "K4_9",
            "text": "Guru menggunakan alat bantu mengajar, dan/atau audio-visual (termasuk TIK) untuk meningkatkan motivasi belajar peserta didik dalam mencapai tujuan pembelajaran.",
            "evidences": [
              "Dokumen supervisi akademik pelaksanaan pembelajaran ( fokus kepada pemanfaatan alat bantu mengajar/ TIK )",
              "Dokumen RPP ( fokus kepada media pembelajaran)"
            ]
          }
        ]
      },
      {
        "number": 5,
        "code": "E",
        "domain": "PEDAGOGIK",
        "title": "Memahami dan mengembangkan potensi",
        "indicators": [
          {
            "no": 1,
            "id": "K5_1",
            "text": "Guru menganalisis hasil belajar berdasarkan segala bentuk penilaian terhadap setiap peserta didik untuk mengetahui tingkat kemajuan masing-masing.",
            "evidences": [
              "Dokumen analisis penilaian hasil belajar",
              "Program remedial dan pengayaan",
              "Catatan harian guru"
            ]
          },
          {
            "no": 2,
            "id": "K5_2",
            "text": "Guru merancang dan melaksanakan aktivitas pembelajaran yang mendorong peserta didik untuk belajar sesuai dengan kecakapan dan pola belajar masing-masing.",
            "evidences": [
              "Dokumen supervisi akademik pelaksanaan pembelajaran ( fokus kepada interkasi guru dan peserta didik ).",
              "Dokumn RPP ( fokus kepada langkah-langkah pembelajaran )"
            ]
          },
          {
            "no": 3,
            "id": "K5_3",
            "text": "Guru merancang dan melaksanakan aktivitas pembelajaran untuk memunculkan daya kreativitas dan kemampuan berfikir kritis peserta didik.",
            "evidences": [
              "Dokumen RPP ( fokus kepada langkah-langkah pembelajaran )",
              "Dokumen Hasil Supervisi akademik ( fokus kepada pelaksanaan pembelajaran )"
            ]
          },
          {
            "no": 4,
            "id": "K5_4",
            "text": "Guru secara aktif membantu peserta didik dalam proses pembelajaran dengan memberikan perhatian kepada setiap individu",
            "evidences": [
              "Dokumen hasil supervisi akademik pelaksanaan pembelajaran ( fokus kepada interaksi guru dengan peserta didik )",
              "Pengamatan guru yang sedang melaksanakan pembelajaran"
            ]
          },
          {
            "no": 5,
            "id": "K5_5",
            "text": "Guru dapat mengidentifikasi dengan benar tentang bakat, minat, potensi, dan kesulitan belajar",
            "evidences": [
              "Catatan harian guru",
              "Dokumen penilaian peserta didik ( Buku nilai peserta didik )"
            ]
          }
        ]
      },
      {
        "number": 6,
        "code": "F",
        "domain": "PEDAGOGIK",
        "title": "Komunikasi dengan peserta didik",
        "indicators": [
          {
            "no": 1,
            "id": "K6_1",
            "text": "Guru menggunakan pertanyaan untuk mengetahui pemahaman dan menjaga partisipasi peserta didik, termasuk memberikan pertanyaan terbuka yang menuntut peserta didik untuk menjawab dengan ide dan pengetahuan mereka.",
            "evidences": [
              "Pengamatan guru yang melaksanakan pembelajaran di kelas.",
              "atau telaah hasil supervisi akademik pelaksanan pembelajaran ( fokus kepada interaksi guru dengan peserta didik ).",
              "Atau melalui pengamatan di kelas dalam pelaksanaan pembelajaran"
            ]
          },
          {
            "no": 2,
            "id": "K6_2",
            "text": "Guru memberikan perhatian dan mendengarkan semua pertanyaan dan tanggapan peserta didik, tanpa menginterupsi, kecuali jika diperlukan untuk membantu atau mengklarifikasi pertanyaan/ tanggapan tersebut.",
            "evidences": [
              "Pengamatan pelaksanaan pembelajaran di kelas.",
              "atau telaah hasil supervisi akademik pelaksanan pembelajaran ( fokus kepada interaksi guru dengan peserta didik )."
            ]
          },
          {
            "no": 3,
            "id": "K6_3",
            "text": "Guru menanggapi pertanyaan peserta didik secara tepat, benar, dan mutakhir, untuk menghilangkan kebingungan pada peserta didik dan sesuai tujuan pembelajaran dan isi kurikulum, tanpa mempermalukannya",
            "evidences": [
              "Pengamatan pelaksanaan pembelajaran pembelajaran di kelas.",
              "atau telaah hasil supervisi akademik pelaksanan pembelajaran ( fokus kepada interaksi guru dengan peserta didik )."
            ]
          },
          {
            "no": 4,
            "id": "K6_4",
            "text": "Guru menyajikan kegiatan pembelajaran yang dapat menumbuhkan kerja sama yang baik antarpeserta didik.",
            "evidences": [
              "Pengamatan pelaksanaan pembelajaran pembelajaran di kelas.",
              "atau telaah hasil supervisi akademik pelaksanan pembelajaran ( fokus kepada interaksi guru dengan peserta didik )."
            ]
          },
          {
            "no": 5,
            "id": "K6_5",
            "text": "Guru mendengarkan dan memberikan perhatian terhadap semua jawaban peserta didik baik",
            "evidences": [
              "Pengamatan pelaksanaan pembelajaran pembelajaran di kelas.",
              "atau telaah hasil supervisi akademik pelaksanan pembelajaran ( fokus kepada interaksi guru dengan peserta didik )."
            ]
          }
        ]
      },
      {
        "number": 7,
        "code": "G",
        "domain": "PEDAGOGIK",
        "title": "Penilaian dan evaluasi",
        "indicators": [
          {
            "no": 1,
            "id": "K7_1",
            "text": "Guru menyusun alat penilaian yang sesuai dengan tujuan pembelajaran untuk mencapai kompetensi tertentu seperti yang tertulis dalam RPP",
            "evidences": [
              "Dokumen RPP ( fokus kepada tujuan pembelajaran dan penilaian/assesmen ).",
              "Perangkat penilaian ( Sebaran soal, kisi-kisi soal/kartu soal)",
              "Analisi hasil penilaian ( analisis ketuntasan/ daya serap)"
            ]
          },
          {
            "no": 2,
            "id": "K7_2",
            "text": "Guru melaksanakan penilaian dengan berbagai teknik dan jenis penilaian, selain penilaian formal yang dilaksanakan madrasah, dan mengumumkan hasil serta implikasinya kepada peserta didik, tentang tingkat pemahaman terhadap materi pembelajaran yang telah dan akan dipelajari",
            "evidences": [
              "Perangkat penilaian ( Sebaran soal, kisi-kisi soal/kartu soal)",
              "Analisi hasil penilaian ( analisis ketuntasan/ daya serap)",
              "Lembar jawaban tes yang sudah ditandatangani orangtua peserta didik",
              "Rekap nilai ( buku leger )"
            ]
          },
          {
            "no": 3,
            "id": "K7_3",
            "text": "Guru menganalisis hasil penilaian untuk mengidentifikasi topik/kompetensi dasar yang sulit sehingga diketahui kekuatan dan kelemahan masing-masing peserta didik untuk keperluan remedial dan pengayaan",
            "evidences": [
              "Dokumen RPP ( fokus kepada tujuan pembelajaran dan penilaian/assesmen ).",
              "Perangkat penilaian ( Sebaran soal, kisi-kisi soal/kartu soal)",
              "Analisi hasil penilaian ( analisis ketuntasan/ daya serap)",
              "Program remedial dan pengayaan"
            ]
          },
          {
            "no": 4,
            "id": "K7_4",
            "text": "Guru memanfaatkan masukan dari peserta didik dan merefleksikannya untuk meningkatkan pembelajaran selanjutnya, dan dapat membuktikannya melalui catatan, jurnal pembelajaran, rancangan pembelajaran, materi tambahan, dan sebagainya",
            "evidences": [
              "Perangkat penilaian ( Sebaran soal, kisi-kisi soal/kartu soal)",
              "Analisi hasil penilaian ( analisis ketuntasan/ daya serap)",
              "Program remedial dan pengayaan",
              "Jurnal Pembelajaran"
            ]
          }
        ]
      },
      {
        "number": 8,
        "code": "H",
        "domain": "KEPRIBADIAN",
        "title": "Bertindak sesuai dengan norma agama, hukum, sosial dan kebudayaan nasional Indonesia",
        "indicators": [
          {
            "no": 1,
            "id": "K8_1",
            "text": "Guru menghargai dan mempromosikan prinsip-prinsip Pancasila sebagai dasar ideologi dan etika bagi semua warga Indonesia.",
            "evidences": [
              "Dokumentasi kegiatan upacara bendera/PHBN ( Foto Kegiatan, daftar hadir, suratbtugas pembina upacara dll )",
              "Surat pernyataan tidak terlibat dalam organisasi terlarang oleh pemerintah",
              "Wawancara dengan guru/kepala madrasah"
            ]
          },
          {
            "no": 2,
            "id": "K8_2",
            "text": "Guru mengembangkan kerja sama dan membina kebersamaan dengan teman sejawat tanpa memperhatikan perbedaan yang ada (misalnya: suku, agama, dan gender).",
            "evidences": [
              "Mengikuti kegiatan guru dalam MGMP/Organisasi guru",
              "Foto kegiatan guru-guru",
              "Wawancara dengan guru /kepala madrasah"
            ]
          }
        ]
      },
      {
        "number": 9,
        "code": "I",
        "domain": "KEPRIBADIAN",
        "title": "Menunjukkan pribadi yang dewasa dan teladan",
        "indicators": [
          {
            "no": 1,
            "id": "K9_1",
            "text": "Guru bertingkah laku santun dalam berbicara, berpenampilan sopan terhadap semua peserta didik, orang tua, dan teman sejawat.",
            "evidences": [
              "Wawancara dengan guru / teman sejawat atau kepala madrasah",
              "Daftar hadir guru dalam melaksanakan tugas pokok ( rekap daftar hadir guru )",
              "Keaktifan di KKG/MGMP"
            ]
          },
          {
            "no": 2,
            "id": "K9_2",
            "text": "Guru mau berbagi pengalaman dengan kolega, termasuk mengundang mereka untuk mengobservasi cara mengajarnya dan memberikan masukan",
            "evidences": [
              "Wawancara dengan guru / teman sejawat atau kepala madrasah",
              "Daftar hadir guru dalam melaksanakan tugas pokok ( rekap daftra hadir guru )",
              "Catatan hasil supervisi pelaksanaan pembelajaran ( laporan supervisi pelaksanaan pembelajaran )",
              "Keaktifan guru di KKG/MGMP"
            ]
          },
          {
            "no": 3,
            "id": "K9_3",
            "text": "Guru mampu mengelola pembelajaran yang membuktikan bahwa guru dihormati oleh peserta didik, sehingga semua peserta didik selalu memperhatikan guru dan berpartisipasi aktif dalam proses pembelajaran",
            "evidences": [
              "Wawancara dengan guru / teman sejawat atau kepala madrasah",
              "Daftar hadir guru dalam melaksanakan tugas pokok ( rekap daftra hadir guru )",
              "Catatan hasil supervisi pelaksanaan pembelajaran ( laporan supervisi pelaksanaan pembelajaran )"
            ]
          },
          {
            "no": 4,
            "id": "K9_4",
            "text": "Guru bersikap dewasa dalam menerima masukan dari peserta didik..",
            "evidences": [
              "Wawancara dengan guru / teman sejawat atau kepala madrasah",
              "Daftar hadir guru dalam melaksanakan tugas pokok ( rekap daftra hadir guru )",
              "Catatan hasil supervisi pelaksanaan pembelajaran ( laporan supervisi pelaksanaan pembelajaran )"
            ]
          },
          {
            "no": 5,
            "id": "K9_5",
            "text": "Guru berperilaku baik untuk mencitrakan nama baik madrasah",
            "evidences": [
              "Wawancara dengan guru / teman sejawat atau kepala madrasah",
              "Daftar hadir guru dalam melaksanakan tugas pokok ( rekap daftra hadir guru )",
              "Catatan hasil supervisi pelaksanaan pembelajaran ( laporan supervisi pelaksanaan pembelajaran )",
              "Keaktifan di KKG/MGMP"
            ]
          }
        ]
      },
      {
        "number": 10,
        "code": "J",
        "domain": "KEPRIBADIAN",
        "title": "Etos kerja, tanggung jawab yang tinggi, dan rasa bangga menjadi guru",
        "indicators": [
          {
            "no": 1,
            "id": "K10_1",
            "text": "Guru mengawali dan mengakhiri pembelajaran dengan tepat waktu",
            "evidences": [
              "Daftar hadir guru",
              "Telaah dokumen hasil supervisi akademik pelaksanaan pembelajaran ( fokus menggunakan alokasi waktu dengan baik )",
              "Kunjungan kelas memantau guru melaksanakan pembelajaran"
            ]
          },
          {
            "no": 2,
            "id": "K10_2",
            "text": "Jika guru harus meninggalkan kelas, guru mengaktifkan peserta didik dengan melakukan hal-hal produktif terkait dengan mata pelajaran, dan meminta guru piket atau guru lain untuk mengawasi kelas.",
            "evidences": [
              "Daftar hadir guru",
              "Surat keterangan/surat cuti/surat tugas",
              "Catatan piket madrasah"
            ]
          },
          {
            "no": 3,
            "id": "K10_3",
            "text": "Guru memenuhi jam mengajar dan dapat melakukan semua kegiatan lain di luar jam mengajar berdasarkan ijin dan persetujuan pengelola madrasah",
            "evidences": [
              "Daftar hadir guru",
              "Telaah dokumen hasil supervisi akademik pelaksanaan pembelajaran ( fokus menggunakan alokasi waktu dengan baik )",
              "Kunjungan kelas memantau guru melaksanakan pembelajaran",
              "Catatan piket madrasah"
            ]
          },
          {
            "no": 4,
            "id": "K10_4",
            "text": "Guru meminta ijin dan memberitahu lebih awal, dengan memberikan alasan dan bukti yang sah jika tidak menghadiri kegiatan yang telah direncanakan, termasuk proses pembelajaran di kelas",
            "evidences": [
              "Daftar hadir guru",
              "Telaah dokumen hasil supervisi akademik pelaksanaan pembelajaran ( fokus menggunakan alokasi waktu dengan baik )",
              "Catatan piket madraasah",
              "Surat keterangan/surat cuti/surat tugas"
            ]
          },
          {
            "no": 5,
            "id": "K10_5",
            "text": "Guru menyelesaikan semua tugas administratif dan non-pembelajaran dengan tepat waktu sesuai standar yang ditetapkan",
            "evidences": [
              "Wawancara dengan guru/ wakamad kurikulum",
              "Telaah dokumen supervisi akademik perencanaan pembelajaran dan penilaian hasil pembelajaran"
            ]
          },
          {
            "no": 6,
            "id": "K10_6",
            "text": "Guru memanfaatkan waktu luang selain mengajar untuk kegiatan yang produktif terkait dengan tugasnya",
            "evidences": [
              "Keaktifan di KKG/MGMP ( surat tugas/dokumen aktivitas di KKG/MGMP )"
            ]
          },
          {
            "no": 7,
            "id": "K10_7",
            "text": "Guru memberikan kontribusi terhadap pengembangan madrasah dan mempunyai prestasi yang berdampak positif terhadap nama baik madrasah.",
            "evidences": [
              "Keaktifan di KKG/MGMP ( surat tugas/dokumen aktivitas di KKG/MGMP )",
              "SK kegiatan di madrasah dan diluar madrasah",
              "Piagam/ sertifikat prestasi guru dalam kegiatan tertentu atau lomba/guru berpretasi"
            ]
          },
          {
            "no": 8,
            "id": "K10_8",
            "text": "Guru merasa bangga dengan profesinya",
            "evidences": [
              "Mempunyai rencana PKB",
              "Wawancara dengan guru/teman sejawat",
              "Aktif dalam organisasi guru madrasah"
            ]
          }
        ]
      },
      {
        "number": 11,
        "code": "K",
        "domain": "SOSIAL",
        "title": "Bersikap inklusif, bertindak obyektif, serta tidak diskriminatif",
        "indicators": [
          {
            "no": 1,
            "id": "K11_1",
            "text": "Guru memperlakukan semua peserta didik secara adil, memberikan perhatian dan bantuan sesuai kebutuhan masing-masing, tanpa memperdulikan faktor personal.",
            "evidences": [
              "Daftar nilai peserta didik",
              "Daftar catatan harian guru.",
              "Hasil wawancara dengan peserta didik"
            ]
          },
          {
            "no": 2,
            "id": "K11_2",
            "text": "Guru menjaga hubungan baik dan peduli dengan teman sejawat (bersifat inklusif), serta berkontribusi positif terhadap semua diskusi formal dan informal terkait dengan pekerjaannya.",
            "evidences": [
              "Daftar catatan harian guru.",
              "Hasil wawancara dengan guru/kepala madrasah"
            ]
          },
          {
            "no": 3,
            "id": "K11_3",
            "text": "Guru sering berinteraksi dengan peserta didik dan tidak membatasi perhatiannya hanya pada kelompok tertentu (misalnya: peserta didik yang pandai, kaya, berasal dari daerah yang sama dengan guru).",
            "evidences": [
              "Daftar catatan harian guru.",
              "Hasil wawancara dengan peserta didik"
            ]
          }
        ]
      },
      {
        "number": 12,
        "code": "L",
        "domain": "SOSIAL",
        "title": "Komunikasi dengan sesama guru, tenaga pendidikan, orang tua peserta didik, dan masyarakat",
        "indicators": [
          {
            "no": 1,
            "id": "K12_1",
            "text": "Guru menyampaikan informasi tentang kemajuan, kesulitan, dan potensi peserta didik kepada orang tuanya, baik dalam pertemuan formal maupun tidak formal antara guru dan orang tua, teman sejawat, dan dapat menunjukkan buktinya",
            "evidences": [
              "Daftar catatan harian guru.",
              "Hasil wawancara dengan guru/orang tua"
            ]
          },
          {
            "no": 2,
            "id": "K12_2",
            "text": "Guru ikut berperan aktif dalam kegiatan di luar pembelajaran yang diselenggarakan madrasah dan masyarakat, berkomunikasi serta berperan aktif dalam kegiatan sosial di masyarakat sekitar",
            "evidences": [
              "Daftar catatan harian guru.",
              "Hasil wawancara dengan guru",
              "Hasil wawancara dengan komite madrasah/orangtua peserta didik"
            ]
          }
        ]
      },
      {
        "number": 13,
        "code": "M",
        "domain": "PROFESIONAL",
        "title": "Penguasaan materi struktur konsep dan pola pikir keilmuan yang mendukung mata pelajaran yang diampu.",
        "indicators": [
          {
            "no": 1,
            "id": "K13_1",
            "text": "Guru mengintegrasikan materi pembelajaran dengan konsep- konsep yang terdapat di dalam Al Qur’an dan Hadits",
            "evidences": [
              "Dokumen RPP ( fokus kepada materi pembelajaran )",
              "Pengamatan guru dalam pelaksanaan pembelajaran"
            ]
          },
          {
            "no": 2,
            "id": "K13_2",
            "text": "Guru melakukan pemetaan standar kompetensi/kompetensi inti dan kompetensi dasar mata pelajaran yang diampunya, untuk mengidentifikasi materi pembelajaran yang dianggap sulit, melakukan perencanaan dan pelaksanaan pembelajaran,dan memperkirakan alokasi waktu yang diperlukan.",
            "evidences": [
              "Dokumen pemetaan KI dan KD",
              "Dokumen RPP",
              "Hasil supervisi akademik perencanaan dan pelaksanaan pembelajaran"
            ]
          },
          {
            "no": 3,
            "id": "K13_3",
            "text": "Guru menyusun materi, perencanaan dan pelaksanaan pembelajaran berisi informasi yang tepat, mutakhir, dan membantu peserta didik untuk memahami konsep materi pembelajaran",
            "evidences": [
              "Dokumen RPP",
              "Pemetaan KI dan KD",
              "Mengamati proses pembelajaran / telaah hasil supervisi akademik pelaksanaan pembelajaran"
            ]
          }
        ]
      },
      {
        "number": 14,
        "code": "N",
        "domain": "PROFESIONAL",
        "title": "Mengembangkan keprofesian melalui tindakan reflektif",
        "indicators": [
          {
            "no": 1,
            "id": "K14_1",
            "text": "Guru melakukan evaluasi diri secara spesifik, lengkap, dan didukung dengan contoh pengalaman diri sendiri",
            "evidences": [
              "Daftar catatan evaluasi diri guru",
              "Rencana tahunan program PKB"
            ]
          },
          {
            "no": 2,
            "id": "K14_2",
            "text": "Guru memiliki jurnal pembelajaran, catatan masukan dari teman sejawat atau hasil penilaian proses pembelajaran sebagai bukti yang menggambarkan kinerjanya",
            "evidences": [
              "Daftar jurnal pembelajaran.",
              "Hasil wawancara dengan guru"
            ]
          },
          {
            "no": 3,
            "id": "K14_3",
            "text": "Guru memanfaatkan bukti gambaran kinerjanya untuk mengembangkan perencanaan dan pelaksanaan pembelajaran selanjutnya dalam program PKB",
            "evidences": [
              "Bukti keikutsertaan dalam melaksanakan kegiatan PKB.",
              "Pernah mengakses laman (website) yang terkait dengan program PKB"
            ]
          },
          {
            "no": 4,
            "id": "K14_4",
            "text": "Guru dapat mengaplikasikan pengalaman PKB dalam perencanaan, pelaksanaan, penilaian pembelajaran dan tindaklanjutnya",
            "evidences": [
              "Daftar nilai peserta didik",
              "Hasil wawancara dengan peserta didik",
              "Program PKB"
            ]
          },
          {
            "no": 5,
            "id": "K14_5",
            "text": "Guru melakukan penelitian, mengembangkan karya inovasi, mengikuti kegiatan ilmiah (misalnya seminar, konferensi), dan aktif dalam melaksanakan PKB.",
            "evidences": [
              "Keikutsertaan dalam anggota profesi (KKG/MGMP).",
              "Hasil karya tulis ilmiah/karya inovatif",
              "Hasil wawancara dangan guru"
            ]
          },
          {
            "no": 6,
            "id": "K14_6",
            "text": "Guru dapat memanfaatkan TIK dalam berkomunikasi dan pelaksanaan PKB.",
            "evidences": [
              "Telaah jejak digital guru dalam penggunaan TIK ( Media sosial, email , drive, aplikasi meeting dan lainnya )",
              "Hasil wawancara dangan guru dan peserta didik"
            ]
          }
        ]
      }
    ]
  },
  "GURU_BK": {
    "code": "GURU_BK",
    "sheet": "INS BK",
    "label": "Guru Bimbingan Konseling (BK)",
    "short_label": "Guru BK",
    "max_score": 68,
    "competencies": [
      {
        "number": 1,
        "code": "A",
        "domain": "PEDAGOGIK",
        "title": "Menguasai teori dan praksis pendidikan.",
        "indicators": [
          {
            "no": 1,
            "id": "K1_1",
            "text": "Guru BK/Konselor dapat menunjukkan dalam perencanaan layanan BK, sesuai dengan landasan dan prinsip-prinsip pendidikan serta layanan yang aktif, kreatif, mandiri, dan berpusat pada peserta didik/konseli.",
            "evidences": [
              "Program BK",
              "Rencana Pelaksanaan Layanan (RPL)",
              "Satuan Pendukung (Satkung)",
              "Data peserta didik/konseli"
            ]
          },
          {
            "no": 2,
            "id": "K1_2",
            "text": "Guru BK/Konselor dapat menunjukkan dalam perencanaan layanan BK, sesuai dengan usia, tahap perkembangan, dan kebutuhan peserta didik/konseli",
            "evidences": [
              "Program BK",
              "Rencana Pelaksanaan Layanan (RPL)",
              "Satuan Pendukung (Satkung)",
              "Data peserta didik/konseli"
            ]
          },
          {
            "no": 3,
            "id": "K1_3",
            "text": "Guru BK/Konselor dapat menunjukkan dalam perencanaan layanan BK, sesuai dengan keragaman latar belakang budaya, ekonomi, dan sosial peserta didik/konseli.",
            "evidences": [
              "Program BK",
              "Rencana Pelaksanaan Layanan (RPL)",
              "Satuan Pendukung (Satkung)",
              "Data peserta didik/konseli"
            ]
          }
        ]
      },
      {
        "number": 2,
        "code": "B",
        "domain": "PEDAGOGIK",
        "title": "Mengaplikasikan pemahaman tentang tugas perkembangan fisiologis dan psikologis serta perilaku konseli.",
        "indicators": [
          {
            "no": 1,
            "id": "K2_1",
            "text": "Peserta didik/konseli diberi kesempatan dalam memperoleh layanan BK sesuai dengan kebutuhan perkembangan mental, emosional, fisik, dan gender.",
            "evidences": [
              "Mengamati pelayanan BK secara klasikal atau kelompok, dan mencermati apakah guru BK/Konselor telah melaksanakan pelayanan BK yang sesuai dengan: kebutuhan perkembangan mental, emosional, fisik, dan gender;"
            ]
          },
          {
            "no": 2,
            "id": "K2_2",
            "text": "Peserta didik/konseli diberi kesempatan dalam memperoleh layanan BK sesuai dengan kebutuhan bakat, minat, potensi pribadi.",
            "evidences": [
              "Penilai mengamati pelayanan BK secara klasikal atau kelompok, dan mencermati apakah guru BK/Konselor telah melaksanakan pelayanan BK yang sesuai dengan: kebutuhan bakat, minat, dan potensi pribadi"
            ]
          },
          {
            "no": 3,
            "id": "K2_3",
            "text": "Peserta didik/konseli diberi kesempatan dalam memperoleh layanan BK sesuai dengan harapan untuk melanjutkan pendidikan dan pilihan karier.",
            "evidences": [
              "Satuan Pendukung (Satkung)",
              "Data peserta didik/konseli",
              "Layanan BK: Peminatan dan Lintas Minat"
            ]
          }
        ]
      },
      {
        "number": 3,
        "code": "C",
        "domain": "PEDAGOGIK",
        "title": "Menguasai esensi layanan BK dalam jalur, jenis, dan jenjang satuan pendidikan",
        "indicators": [
          {
            "no": 1,
            "id": "K3_1",
            "text": "Layanan BK yang diprogramkan oleh guru BK/Konselor telah memenuhi esensi layanan pada jalur satuan pendidikan formal di lingkup kementerian agama.",
            "evidences": [
              "Program BK",
              "Rencana Pelaksanaan Layanan (RPL)",
              "Satuan Pendukung (Satkung)",
              "Data peserta didik/konseli"
            ]
          },
          {
            "no": 2,
            "id": "K3_2",
            "text": "Layanan BK yang diprogramkan oleh guru BK/Konselor telah memenuhi esensi layanan pada jenis satuan pendidikan madrasah reguler, keagamaan, kejuruan, dan kekhususan.",
            "evidences": [
              "Program BK",
              "Rencana Pelaksanaan Layanan (RPL)",
              "Satuan Pendukung (Satkung)",
              "Data peserta didik/konseli"
            ]
          },
          {
            "no": 3,
            "id": "K3_3",
            "text": "Layanan BK yang diprogramkan oleh guru BK/Konselor telah memenuhi esensi layanan pada jenjang Ibtidaiyah, Tsanawiyah, maupun Aliyah..",
            "evidences": [
              "Program BK",
              "Rencana Pelaksanaan Layanan (RPL)",
              "Satuan Pendukung (Satkung)",
              "Data peserta didik/konseli"
            ]
          }
        ]
      },
      {
        "number": 4,
        "code": "D",
        "domain": "KEPRIBADIAN",
        "title": "Beriman dan bertakwa kepada Tuhan Yang Maha Esa.",
        "indicators": [
          {
            "no": 1,
            "id": "K4_1",
            "text": "Guru BK/Konselor berpenampilan rapi dan bersih.",
            "evidences": [
              "Mengamati penampilan guru BK/Konselor dalam berpakaian"
            ]
          },
          {
            "no": 2,
            "id": "K4_2",
            "text": "Guru BK/Konselor berbicara dengan santun dan jujur kepada peserta didik/konseli.",
            "evidences": [
              "Mengamati penampilan guru BK/Konselor cara berbicara kepada peserta didik/konseli"
            ]
          },
          {
            "no": 3,
            "id": "K4_3",
            "text": "Guru BK/Konselor bersikap dan mendorong kepada peserta didik/konseli untuk bersikap toleran",
            "evidences": [
              "Mengamati sikap dan cara guru BK/Konselor dalam mendorong peserta didik/konseli untuk bersikap toleran."
            ]
          },
          {
            "no": 4,
            "id": "K4_4",
            "text": "Guru BK/Konselor memperlihatkan konsistensi dan memotivasi peserta didik/konseli dalam melaksanakan ibadah.",
            "evidences": [
              "Mengamati konsistensi guru BK/Konselor dalam beribadah dan memotivasi peserta didik untuk beribadah."
            ]
          }
        ]
      },
      {
        "number": 5,
        "code": "E",
        "domain": "KEPRIBADIAN",
        "title": "Menghargai dan menjunjung tinggi nilai-nilai kemanusiaan, individualitas dan kebebasan memilih.",
        "indicators": [
          {
            "no": 1,
            "id": "K5_1",
            "text": "Guru BK/Konselor merencanakan layanan BK yang mengacu kepada pengaplikasian pandangan dinamis tentang manusia sebagai makhluk bermoral spiritual, sosial, dan individu.",
            "evidences": [
              "Program BK",
              "Rencana Pelaksanaan Layanan (RPL)",
              "Satuan Pendukung (Satkung)",
              "Data peserta didik/konseli"
            ]
          },
          {
            "no": 2,
            "id": "K5_2",
            "text": "Pelayanan BK yang dirancang oleh Guru BK/Konselor mendorong kepada pengembangan potensi positif individu.",
            "evidences": [
              "Program BK",
              "Rencana Pelaksanaan Layanan (RPL)",
              "Satuan Pendukung (Satkung)",
              "Data peserta didik/konseli"
            ]
          },
          {
            "no": 3,
            "id": "K5_3",
            "text": "Rancangan pelayanan BK mengacu kepada kebutuhan dan masukan balik eserta didik/konseli.",
            "evidences": [
              "Program BK",
              "Rencana Pelaksanaan Layanan (RPL)",
              "Satuan Pendukung (Satkung)",
              "Data peserta didik/konseli"
            ]
          },
          {
            "no": 4,
            "id": "K5_4",
            "text": "Pelayanan BK dirancang untuk mengembangkan sikap toleran dalam menjunjung hak asasi manusia pada peserta didik/konseli.",
            "evidences": [
              "Program BK",
              "Rencana Pelaksanaan Layanan (RPL)",
              "Satuan Pendukung (Satkung)",
              "Data peserta didik/konseli"
            ]
          }
        ]
      },
      {
        "number": 6,
        "code": "F",
        "domain": "KEPRIBADIAN",
        "title": "Menunjukkan integritas dan stabilitas kepribadian yang kuat.",
        "indicators": [
          {
            "no": 1,
            "id": "K6_1",
            "text": "Guru BK/Konselor menunjukkan kepribadian, kestabilan emosi dan perilaku yang terpuji, jujur, sabar, ramah, dan konsisten.",
            "evidences": [
              "Wawancara kepada teman sejawat dan perwakilan peserta didik/konseli tentang kepribadian, kestabilan emosi, dan perilaku terpuji, jujur, sabar, ramah, dan konsisten"
            ]
          },
          {
            "no": 2,
            "id": "K6_2",
            "text": "Guru BK/Konselor menunjukkan kepekaan dan bersikap empati terhadap keragaman dan perubahan.",
            "evidences": [
              "Wawancara kepada teman sejawat dan perwakilan peserta didik/konseli tentang kepekaan dan bersikap empati terhadap keragaman dan perubahan."
            ]
          },
          {
            "no": 3,
            "id": "K6_3",
            "text": "Guru BK/Konselor menampilkan toleransi tinggi terhadap peserta didik/konseli yang menghadapi stres dan frustrasi.",
            "evidences": [
              "Wawancra teman sejawat dan perwakilan peserta didik/konseli tentang toleransi tinggi terhadap peserta didik/konseli yang menghadapi stres dan frustrasi."
            ]
          }
        ]
      },
      {
        "number": 7,
        "code": "G",
        "domain": "KEPRIBADIAN",
        "title": "Menampilkan kinerja berkualitas tinggi",
        "indicators": [
          {
            "no": 1,
            "id": "K7_1",
            "text": "Guru BK/Konselor memotivasi peserta didik/konseli untuk berpartisipasi aktif dalam layanan BK yang diberikan.",
            "evidences": [
              "Mengamati, apakah peserta didik/konseli berpartisipasi aktif dalam kegiatan pelayanan BK."
            ]
          },
          {
            "no": 2,
            "id": "K7_2",
            "text": "Guru BK/Konselor melaksanakan pelayanan BK yang efektif sesuai dengan rancangan untuk mencapai tujuan pelayanan BK dalam waktu yang tersedia.",
            "evidences": [
              "Mengamati, apakah peserta didik/konseli mengerti dan mengikuti prosedur pelayanan sesuai dengan waktu yang disediakan"
            ]
          },
          {
            "no": 3,
            "id": "K7_3",
            "text": "Guru BK/Konselor melaksanakan tugas layanan BK secara mandiri, disiplin, dan semangat agar peserta didik/konseli berpartisipasi secara aktif.",
            "evidences": [
              "Mengamati, apakah guru BK/Konselor melaksanakan kegiatan pelayanan BK secara lancar sesuai dengan rancangan dan tujuan yang akan dicapai"
            ]
          }
        ]
      },
      {
        "number": 8,
        "code": "H",
        "domain": "SOSIAL",
        "title": "Mengimplementasikan kolaborasi internal di tempat bekerja.",
        "indicators": [
          {
            "no": 1,
            "id": "K8_1",
            "text": "Guru BK/Konselor merencanakan pelayanan BK dengan menyertakan pihak-pihak terkait di madrasah.",
            "evidences": [
              "Program BK",
              "Rencana Pelaksanaan Layanan (RPL)",
              "Satuan Pendukung (Satkung)",
              "Data peserta didik/konseli"
            ]
          },
          {
            "no": 2,
            "id": "K8_2",
            "text": "Guru BK/Konselor melakukan kerja sama dengan pihak-pihak terkait dalam melaksanakan pelayanan BK di madrasah",
            "evidences": [
              "MOU atau dokumen kerjasama dengan pihak lain",
              "Foto kegiatan kerjasama dengan pihak lain"
            ]
          },
          {
            "no": 3,
            "id": "K8_3",
            "text": "Guru BK/Konselor dapat menunjukkan bukti bagaimana menjelaskan program dan hasil layanan BK kepada pihak-pihak terkait di madrasah.",
            "evidences": [
              "MOU atau dokumen kerjasama dengan pihak lain",
              "Foto kegiatan kerjasama dengan pihak lain",
              "Wawancara dengan pihak terkait"
            ]
          },
          {
            "no": 4,
            "id": "K8_4",
            "text": "Guru BK/Konselor dapat menunjukkan bukti permintaan guru lain untuk membantu penyelesaian permasalahan layanan",
            "evidences": [
              "Dokumen dan bukti-bukti lain berkaitan dengan permintaan guru lain untuk membantu penyelesaian permasalahan layanan"
            ]
          }
        ]
      },
      {
        "number": 9,
        "code": "I",
        "domain": "SOSIAL",
        "title": "Berperan dalam organisasi dan kegiatan profesi BK.",
        "indicators": [
          {
            "no": 1,
            "id": "K9_1",
            "text": "Guru BK/Konselor berpartisipasi aktif dalam proses pengembangan diri melalui organisasi profesi guru BK/Konselor.",
            "evidences": [
              "Keanggotaan MGBK",
              "SK pengurus MGBK",
              "Sertifikat pelatihan"
            ]
          },
          {
            "no": 2,
            "id": "K9_2",
            "text": "Guru BK/Konselor dapat memanfaatkan organisasi profesi BK/Konselor untuk membangun kolaborasi dalam pengembangan program BK.",
            "evidences": [
              "Keanggotaan MGBK",
              "SK pengurus MGBK"
            ]
          }
        ]
      },
      {
        "number": 10,
        "code": "J",
        "domain": "SOSIAL",
        "title": "Mengimplementasi kolaborasi antar profesi",
        "indicators": [
          {
            "no": 1,
            "id": "K10_1",
            "text": "Guru BK/Konselor dapat menunjukkan bukti membina hubungan dengan organisasi profesi lain.",
            "evidences": [
              "Program layanan BK",
              "MOU dengan institusi/profesi lain"
            ]
          },
          {
            "no": 2,
            "id": "K10_2",
            "text": "Guru BK/Konselor dapat berkolaborasi dengan institusi atau profesi lain untuk mencapai tujuan pelayanan BK.",
            "evidences": [
              "Program layanan BK",
              "MOU dengan institusi/profesi lain"
            ]
          },
          {
            "no": 3,
            "id": "K10_3",
            "text": "Guru BK/Konselor dapat melakukan referal kepada ahli lain untuk membantu penyelesaian permasalahan peserta didik/konseli sesuai kebutuhan",
            "evidences": [
              "Program layanan BK",
              "MOU dengan institusi/profesi lain"
            ]
          }
        ]
      },
      {
        "number": 11,
        "code": "K",
        "domain": "PROFESIONAL",
        "title": "Menguasai konsep dan praksis asesmen untuk memahami kondisi, kebutuhan dan masalah konseli",
        "indicators": [
          {
            "no": 1,
            "id": "K11_1",
            "text": "Guru BK/Konselor dapat mengembangkan instrumen nontes (pedoman wawancara, angket, inventori, dll.) untuk keperluan pelayanan BK.",
            "evidences": [
              "Instrumen nontes yang telah dikembangkan dan atau digunakan untuk keperluan pelayanan BK"
            ]
          },
          {
            "no": 2,
            "id": "K11_2",
            "text": "Guru BK/Konselor dapat mengaplikasikan instrumen nontes untuk mengungkap kondisi aktual peserta didik/konseli berkaitan dengan lingkungan.",
            "evidences": [
              "Instrumen nontes yang telah terisi oleh peserta didik/konseli"
            ]
          },
          {
            "no": 3,
            "id": "K11_3",
            "text": "Guru BK/Konselor dapat mendeskripsikan instrumen penilaian yang digunakan dalam pelayanan BK sesuai dengan kebutuhan peserta didik/konseli",
            "evidences": [
              "Laporan hasil instrumen nontes dari peserta didik/konseli"
            ]
          },
          {
            "no": 4,
            "id": "K11_4",
            "text": "Guru BK/Konselor dapat memilih jenis instrumen penilaian (Inventori Tugas Perkembangan/ITP, Alat Ungkap Masalah/AUM, Daftar Cek Masalah/DCM, atau instrumen non tes lainnya) yang sesuai dengan kebutuhan layanan bimbingan dan konseling.",
            "evidences": [
              "Contoh instrumen nontes untuk peserta didik/konseli"
            ]
          },
          {
            "no": 5,
            "id": "K11_5",
            "text": "Guru BK/Konselor dapat mengadministrasikan penilaian (merencanakan, melaksanakan, mengolah dan menganalisis data) untuk mengungkap kemampuan dasar dan kecenderungan pribadi peserta didik/konseli.",
            "evidences": [
              "Administrasi penilaian untuk mengungkap kemampuan dasar dan kecenderungan pribadi peserta didik/konseli."
            ]
          },
          {
            "no": 6,
            "id": "K11_6",
            "text": "Guru BK/Konselor dapat mengadministrasikan teknik penilaian (data catatan pribadi, kemampuan akademik, hasil evaluasi belajar, dan hasil psikotes) untuk mengungkap masalah peserta didik/konseli",
            "evidences": [
              "Administrasi teknik penilaian seperti data catatan pribadi, kemampuan akademik/hasil evaluasi belajar, hasil psikotes, dll"
            ]
          },
          {
            "no": 7,
            "id": "K11_7",
            "text": "Guru BK/Konselor dapat menampilkan tanggung jawab profesional didik sesuai dengan asas BK (misalnya kerahasiaan, keterbukaan, dan kekinian) dalam praktik penilaian. Dan penyampaian hasilnya",
            "evidences": [
              "Kode etik Profesi BK",
              "Pakta Integritas"
            ]
          }
        ]
      },
      {
        "number": 12,
        "code": "L",
        "domain": "PROFESIONAL",
        "title": "Menguasai kerangka teoritis dan praksis BK.",
        "indicators": [
          {
            "no": 1,
            "id": "K12_1",
            "text": "Guru BK/Konselor dapat mengaplikasikan hakikat pelayanan BK (tujuan, prinsip, asas, fungsi, dan landasan).",
            "evidences": [
              "Hasil supervisi akademik pelaksanaan bimbingan/pengamatan dalam proses pembimbingan"
            ]
          },
          {
            "no": 2,
            "id": "K12_2",
            "text": "Guru BK/Konselor dapat menentukankah arah profesi BK (peran sebagai guru BK/konselor).",
            "evidences": [
              "Program Layanan BK",
              "RPL",
              "Satkung"
            ]
          },
          {
            "no": 3,
            "id": "K12_3",
            "text": "Guru BK/Konselor dapat mengaplikasikan dasar-dasar pelayanan BK.",
            "evidences": [
              "Laporan pelaksanaan layanan konseling individu"
            ]
          },
          {
            "no": 4,
            "id": "K12_4",
            "text": "Guru BK/Konselor dapat mengaplikasikan pelayanan BK sesuai kondisi dan tuntutan wilayah kerja.",
            "evidences": [
              "Laporan layanan BK kepada Kepala Madrasah dan wilayah kerjanya"
            ]
          },
          {
            "no": 5,
            "id": "K12_5",
            "text": "Guru BK/Konselor dapat mengaplikasikan pendekatan /model/jenis pelayanan dan kegiatan pendukung bimbingan dan konseling.",
            "evidences": [
              "Program Layanan BK",
              "RPL",
              "Satkung"
            ]
          },
          {
            "no": 6,
            "id": "K12_6",
            "text": "Guru BK/Konselor dapat mengaplikasikan praktik format pelayanan BK (klasikal, kelompok dan individual).",
            "evidences": [
              "Program Layanan BK",
              "RPL",
              "Satkung"
            ]
          }
        ]
      },
      {
        "number": 13,
        "code": "M",
        "domain": "PROFESIONAL",
        "title": "Merancang program BK",
        "indicators": [
          {
            "no": 1,
            "id": "K13_1",
            "text": "Guru BK/Konselor dapat menganalisis kebutuhan peserta didik/konseli.",
            "evidences": [
              "Analisisi asesmen peserta didik/konseli"
            ]
          },
          {
            "no": 2,
            "id": "K13_2",
            "text": "Guru BK/Konselor dapat menyusun program BK yang berkelanjutan berdasar kebutuhan peserta didik/konseli secara komprehensif dengan pendekatan perkemba",
            "evidences": [
              "Program Layanan BK",
              "RPL",
              "Satkung"
            ]
          },
          {
            "no": 3,
            "id": "K13_3",
            "text": "Guru BK/Konselor dapat menyusun rencana pelaksanaan layanan BK",
            "evidences": [
              "Dokumen RPL"
            ]
          },
          {
            "no": 4,
            "id": "K13_4",
            "text": "Guru BK/Konselor dapat merencanakan sarana dan biaya penyelenggaraan program pelayanan BK.",
            "evidences": [
              "Program layanan BK ( fokus kepada rencana sarana dan biaya)"
            ]
          }
        ]
      },
      {
        "number": 14,
        "code": "N",
        "domain": "PROFESIONAL",
        "title": "Mengimplementasikan program BK yang komprehensif.",
        "indicators": [
          {
            "no": 1,
            "id": "K14_1",
            "text": "Guru BK/Konselor dapat melaksanakan program pelayanan BK.",
            "evidences": [
              "Program layanan BK",
              "Laporan pelaksanaaan program layanan BK"
            ]
          },
          {
            "no": 2,
            "id": "K14_2",
            "text": "Guru BK/Konselor dapat melaksanakan pendekatan kolaboratif dengan pihak terkait dalam pelayanan BK",
            "evidences": [
              "Program layanan BK",
              "MOU dengan institusi/pihak terkait"
            ]
          },
          {
            "no": 3,
            "id": "K14_3",
            "text": "Guru BK/Konselor dapat memfasilitasi perkembangan akademik, karier, personal/ pribadi, dan sosial peserta didik/konseli.",
            "evidences": [
              "Daftar peserta didik/konseli",
              "Buku pribadi",
              "Datar kebutuhan dan permasalahan"
            ]
          },
          {
            "no": 4,
            "id": "K14_4",
            "text": "Guru BK/Konselor dapat mengelola sarana dan biaya penyelenggaraan program pelayanan BK.",
            "evidences": [
              "Buku laporan penggunaan dana layanan BK"
            ]
          }
        ]
      },
      {
        "number": 15,
        "code": "O",
        "domain": "PROFESIONAL",
        "title": "Menilai proses dan hasil kegiatan BK.",
        "indicators": [
          {
            "no": 1,
            "id": "K15_1",
            "text": "Guru BK/Konselor dapat melakukan evaluasi hasil, proses, dan program pelayanan BK.",
            "evidences": [
              "Data hasil dan laporan evaluasi program pelayanan BK (lapelprog)."
            ]
          },
          {
            "no": 2,
            "id": "K15_2",
            "text": "Guru BK/Konselor dapat melakukan penyesuaian proses pelayanan BK.",
            "evidences": [
              "Laporan hasil layanan BK"
            ]
          },
          {
            "no": 3,
            "id": "K15_3",
            "text": "Guru BK/Konselor dapat menginformasikan hasil pelaksanaan evaluasi pelayanan BK kepada pihak terkait.",
            "evidences": [
              "Daftar peserta didik/konseli",
              "Buku pribadi",
              "Datar kebutuhan dan permasalahan"
            ]
          },
          {
            "no": 4,
            "id": "K15_4",
            "text": "Guru BK/Konselor dapat menggunakan hasil pelaksanaan evaluasi untuk merevisi dan mengembangkan program pelayanan BK",
            "evidences": [
              "Rencana Tindak Lanjut hasil pelaksanaan program layanan BK"
            ]
          }
        ]
      },
      {
        "number": 16,
        "code": "P",
        "domain": "PROFESIONAL",
        "title": "Memiliki kesadaran dan komitmen terhadap etika profesional",
        "indicators": [
          {
            "no": 1,
            "id": "K16_1",
            "text": "Guru BK/Konselor dapat memberdayakan kekuatan pribadi dan keprofesionalan guru BK/konselor.",
            "evidences": [
              "Hasil evaluasi diri program PKB"
            ]
          },
          {
            "no": 2,
            "id": "K16_2",
            "text": "Guru BK/Konselor dapat meminimalisasikan keterbatasan pribadi dan faktor pendukung pelaksanaan pelayanan BK.",
            "evidences": [
              "Program layanan Bk yang memanfaatkan sarana pendukung"
            ]
          },
          {
            "no": 3,
            "id": "K16_3",
            "text": "Guru BK/Konselor dapat menyelenggarakan pelayanan BK sesuai dengan kewenangan dan kode etik profesional guru BK/konselor.",
            "evidences": [
              "Kode Etik profesional guru BK/Konselor"
            ]
          },
          {
            "no": 4,
            "id": "K16_4",
            "text": "Guru BK/Konselor dapat mempertahankan objektivitas dan menjaga agar tidak larut dengan masalah peserta didik/konseli",
            "evidences": [
              "Kode Etik profesional guru BK/Konselor"
            ]
          },
          {
            "no": 5,
            "id": "K16_5",
            "text": "Guru BK/Konselor dapat melaksanakan layanan pendukung sesuai kebutuhan peserta didik/konseli (misalnya alih tangan kasus, kunjungan rumah, konferensi kasus, instrumen bimbingan, himpunan data)",
            "evidences": [
              "Laporan pelaksanaan program (lapelprog)."
            ]
          },
          {
            "no": 6,
            "id": "K16_6",
            "text": "Guru BK/Konselor dapat menghargai identitas profesional dan pengembangan profesi",
            "evidences": [
              "Kode etik guru BK"
            ]
          },
          {
            "no": 7,
            "id": "K16_7",
            "text": "Guru BK/Konselor dapat mendahulukan kepentingan peserta didik/konseli daripada kepentingan pribadi guru BK/konselor",
            "evidences": [
              "Wawancara dengan peserta didik/konseli dan guru"
            ]
          }
        ]
      },
      {
        "number": 17,
        "code": "Q",
        "domain": "PROFESIONAL",
        "title": "Menguasai konsep dan praksis penelitian dalam BK.",
        "indicators": [
          {
            "no": 1,
            "id": "K17_1",
            "text": "Guru BK/Konselor dapat mendeskripsikan jenis dan metode penelitian dalam BK.",
            "evidences": [
              "Laporan PTK guru BK"
            ]
          },
          {
            "no": 2,
            "id": "K17_2",
            "text": "Guru BK/Konselor mampu merancang penelitian dalam BK",
            "evidences": [
              "Laporan PTK guru BK"
            ]
          },
          {
            "no": 3,
            "id": "K17_3",
            "text": "Guru BK/Konselor dapat melaksanakan penelitian dalam BK.",
            "evidences": [
              "Laporan PTK guru BK"
            ]
          },
          {
            "no": 4,
            "id": "K17_4",
            "text": "Guru BK/Konselor dapat memanfaatkan hasil penelitian dalam BK dengan mengakses jurnal yang relevan.",
            "evidences": [
              "Laporan PTK guru BK Jurnal yang relevan dengan BK"
            ]
          }
        ]
      }
    ]
  },
  "GURU_TIK": {
    "code": "GURU_TIK",
    "sheet": "INS TIK",
    "label": "Guru TIK",
    "short_label": "Guru TIK",
    "max_score": 48,
    "competencies": [
      {
        "number": 1,
        "code": "A",
        "domain": "PEDAGOGIK",
        "title": "Mengenal karakteristik peserta didik",
        "indicators": [
          {
            "no": 1,
            "id": "K1_1",
            "text": "Guru TIK dapat mengidentifikasi karakteristik belajar setiap peserta didik yang dibimbingnya.",
            "evidences": [
              "Dokumen daftar hadir peserta didik",
              "Dokumen supervisi proses pembelajaran.",
              "Daftar catatan harian guru.",
              "Hasil wawancara dengan guru"
            ]
          },
          {
            "no": 2,
            "id": "K1_2",
            "text": "Guru TIK dapat mengelola kelas agar semua Siswa mendapatkan kesempatan yang sama untuk berpartisipasi aktif dalam kegiatan bimbingan TIK.",
            "evidences": [
              "Dokumen daftar hadir peserta didik",
              "Dokumen supervisi proses pembelajaran.",
              "Daftar catatan harian guru.",
              "Hasil wawancara dengan guru"
            ]
          },
          {
            "no": 3,
            "id": "K1_3",
            "text": "Guru TIK membantu mengembangkan potensi dan mengatasi kekurangan peserta didik .",
            "evidences": [
              "Dokumen daftar hadir peserta didik",
              "Daftar catatan kemajuan dan perkembangan belajar peserta didik",
              "Hasil wawancara dengan peserta didik"
            ]
          },
          {
            "no": 4,
            "id": "K1_4",
            "text": "Guru TIK memperhatikan peserta didik agar dapat mengikuti aktivitas bimbingan, sehingga peserta didik tersebut tidak termarginalkan (tersisihkan/diolok-olok/ minder)",
            "evidences": [
              "Dokumen supervisi proses pembelajaran.",
              "Daftar catatan harian guru.",
              "Hasil wawancara dengan guru"
            ]
          },
          {
            "no": 5,
            "id": "K1_5",
            "text": "Guru TIK dapat mengidentifikasi karakteristik belajar setiap peserta didik yang dibimbingnya",
            "evidences": [
              "Dokumen supervisi proses pembelajaran.",
              "Daftar catatan harian guru.",
              "Hasil wawancara dengan peserta didik"
            ]
          }
        ]
      },
      {
        "number": 2,
        "code": "B",
        "domain": "PEDAGOGIK",
        "title": "Merancang program guru TIK.",
        "indicators": [
          {
            "no": 1,
            "id": "K2_1",
            "text": "Guru TIK merancang program bimbingan TIK (analisis kebutuhan, program tahunan, program semester, silabus, dan rencana pelaksanaan bimbingan TIK, rancangan evaluasi)",
            "evidences": [
              "Hasil analisis kebutuhan bimbingan/Fasilitasi TIK",
              "Program tahunan,",
              "Program semester,",
              "Silabus",
              "Rencana Pelaksanaan Bimbingan /Fasilitasi TIK"
            ]
          },
          {
            "no": 2,
            "id": "K2_2",
            "text": "Guru TIK merancang program fasilitasi TIK untuk guru (analisis kebutuhan guru, penjadwalan, bentuk kegiatan)",
            "evidences": [
              "Dokumen Program Guru/Analisa kebutuhan guru",
              "Jadwal kegiatan bimbingan/fasilitasi TIK"
            ]
          },
          {
            "no": 3,
            "id": "K2_3",
            "text": "Guru TIK merancang program fasilitasi TIK untuk tenaga kependidikan (analisis kebutuhan guru, penjadwalan, bentuk kegiatan)",
            "evidences": [
              "Hasil analisis kebutuhan bimbingan/Fasilitasi TIK",
              "Jadwal kegiatan dan bentuk kegitan"
            ]
          },
          {
            "no": 4,
            "id": "K2_4",
            "text": "Guru TIK merancang program fasilitasi TIK untuk Madrasah mengenai pembelajaran, penilaian, dan Ujian Berbasis Komputer dalam Jaringan",
            "evidences": [
              "Dokumen rancangan program fasilitasi TIK untuk Madrasah",
              "Dokumen konsep penilaian dan Ujian berbasis komputer/analisis kebutuhan madrasah."
            ]
          }
        ]
      },
      {
        "number": 3,
        "code": "C",
        "domain": "PEDAGOGIK",
        "title": "Melaksanakan kegiatan pembimbingan TIK",
        "indicators": [
          {
            "no": 1,
            "id": "K3_1",
            "text": "Guru TIK melaksanakan pembimbingan dengan menyenangkan peserta didik",
            "evidences": [
              "Dokumen RPB guru TIK",
              "Hasil supervisi guru",
              "Hasil wawancara dengan peserta didik"
            ]
          },
          {
            "no": 2,
            "id": "K3_2",
            "text": "Guru TIK melaksanakan pembimbingan yang menantang keingintahuan peserta didik",
            "evidences": [
              "Dokumen RPB guru TIK",
              "Hasil supervisi guru",
              "Hasil wawancara dengan peserta didik"
            ]
          },
          {
            "no": 3,
            "id": "K3_3",
            "text": "Guru TIK melaksanakan pembimbingan TIK secara klasikal/kelompok atau individu.",
            "evidences": [
              "Dokumen RPB guru TIK",
              "Jadwal kegiatan pembimbingan TIK",
              "Catatan harian guru"
            ]
          },
          {
            "no": 4,
            "id": "K3_4",
            "text": "Guru TIK mengecek kemajuan pemahaman dan keterampilan peserta didik terhadap materi pembimbingan TIK sebelum melanjutkan ke tahap/topik berikutnya",
            "evidences": [
              "Dokumen RPB guru TIK",
              "Daftar hadir peserta didik dalam bimbingan TIK",
              "laporan hasil capaian kompetensi TIK peserta didik"
            ]
          },
          {
            "no": 5,
            "id": "K3_5",
            "text": "Guru TIK melaksanakan pembimbingan untuk mencari, mengolah, menyimpan, menyajikan, serta menyebarkan data dan informasi dalam berbagai cara untuk mendukung kelancaran proses belajar Siswa.",
            "evidences": [
              "Dokumen RPB guru TIK",
              "Daftar hadir peserta didik dalam bimbingan TIK",
              "Hasil supervisi guru TIK",
              "Catatan harian bimbingan",
              "Hasil wawancara dengan peserta didik"
            ]
          },
          {
            "no": 6,
            "id": "K3_6",
            "text": "Guru TIK memperhatikan setiap pertanyaan /jawaban peserta didik serta mengarahkannya untuk memaksimalkan pemahaman materi bimbingan",
            "evidences": [
              "Daftar hadir peserta didik dalam bimbingan TIK",
              "Catatan harian guru pada perkembangan peserta didik",
              "Hasil supervise guru TIK"
            ]
          },
          {
            "no": 7,
            "id": "K3_7",
            "text": "Guru TIK melaksanakan penilaian proses dan/atau penilaian hasil pembimbingan TIK.",
            "evidences": [
              "Dokumen hasil penilaian",
              "Dokumen data daftar ,penugasan, penilaian peserta didik"
            ]
          }
        ]
      },
      {
        "number": 4,
        "code": "D",
        "domain": "KEPRIBADIAN",
        "title": "Bertindak sesuai dengan norma agama, hukum, sosial dan kebudayaan nasional",
        "indicators": [
          {
            "no": 1,
            "id": "K4_1",
            "text": "Guru TIK menghargai, mengamalkan, dan mengembangkan nilai-nilai Pancasila sebagai dasar ideologi dan etika serta norma agama bagi semua warga Indonesia",
            "evidences": [
              "Dokumentasi kegiatan upacara bendera/PHBN ( Foto Kegiatan, daftar hadir, suratbtugas pembina uapacara dll )",
              "Surat pernyataan tidak terlibat dalam organisasi terlarang oleh pemerintah",
              "Wawancara dengan guru/kepala madrasah"
            ]
          },
          {
            "no": 2,
            "id": "K4_2",
            "text": "Guru TIK memiliki rasa persatuan dan kesatuan sebagai bangsa Indonesia",
            "evidences": [
              "Dokumentasi kegiatan upacara bendera/PHBN (Foto Kegiatan, daftar hadir, suratbtugas pembina upacara )",
              "Surat pernyataan tidak terlibat dalam organisasi terlarang oleh pemerintah",
              "Wawancara dengan guru/kepala madrasah"
            ]
          },
          {
            "no": 3,
            "id": "K4_3",
            "text": "Guru TIK Mengembangkan kerja sama dan membina kebersamaan dengan teman sejawat sesuai dengan kondisi dan keberadaan masing-masing",
            "evidences": [
              "Mengikuti kegiatan guru dalam MGMP/Organisai guru",
              "Foto kegiatan guru-guru",
              "Wawancara dengan guru /kepala madrasah"
            ]
          },
          {
            "no": 4,
            "id": "K4_4",
            "text": "Guru TIK saling menghormati dan menghargai teman sejawat sesuai dengan kondisi dan keberadaan masing-masing",
            "evidences": [
              "Wawancara dengan teman sejawat",
              "Wawancara dengan tenaga kependidikan"
            ]
          },
          {
            "no": 5,
            "id": "K4_5",
            "text": "Guru TIK bertingkah laku sopan dalam berbicara, berpenampilan, dan berbuat terhadap semua peserta didik, orang tua, dan teman sejawat",
            "evidences": [
              "Wawancara dengan teman sejawat",
              "Wawancara dengan peserta didik",
              "Wawancara dengan tenaga kependidikan"
            ]
          },
          {
            "no": 6,
            "id": "K4_6",
            "text": "Guru TIK bersikap dewasa dalam menerima masukan dari peserta didik dan memberikan kesempatan kepada peserta didik untuk berpartisipasi dalam proses bimbingan",
            "evidences": [
              "Wawancara dengan peserta didik",
              "Data supervisi guru TIK (pada bagian guru TIK memberikan kesempatan peserta didik dlm proses pembelajaran)"
            ]
          },
          {
            "no": 7,
            "id": "K4_7",
            "text": "Guru TIK berperilaku baik sejalan dengan norma agama untuk mencitrakan nama baik Madrasah",
            "evidences": [
              "Wawancara dengan teman sejawat",
              "Wawancara dengan tenaga kependidikan"
            ]
          }
        ]
      },
      {
        "number": 5,
        "code": "E",
        "domain": "KEPRIBADIAN",
        "title": "Memiliki etos kerja, tanggung jawab yang tinggi, rasa bangga menjadi guru",
        "indicators": [
          {
            "no": 1,
            "id": "K5_1",
            "text": "Guru TIK menyelesaikan semua tugas administratif pembimbingan TIK dan atau tugas non- pembimbingan TIK dengan tepat waktu sesuai standar yang ditetapkan.",
            "evidences": [
              "Wawancara dengan kepala madrasah",
              "Dokumen seluruh administrasi guru TIK"
            ]
          },
          {
            "no": 2,
            "id": "K5_2",
            "text": "Guru TIK memanfaatkan waktu luang selain mengajar untuk kegiatan yang produktif terkait dengan tugasnya",
            "evidences": [
              "Wawancara dengan kepala madrasah",
              "Wawancara dengan guru TIK",
              "Dokumen/foto kegiatan hasil produktif guru TIK",
              "Keaktifan di KKG/MGMP"
            ]
          },
          {
            "no": 3,
            "id": "K5_3",
            "text": "Guru TIK memberikan kontribusi terhadap pengembangan madrasah dan mempunyai prestasi yang berdampak positif terhadap nama baik madrasah.",
            "evidences": [
              "Wawancara dengan guru",
              "Dokumen sertifikat/piagam keikutsertaan dalam kegiatan yang membawa nama madrasah",
              "Keaktifan di KKG/MGMP"
            ]
          },
          {
            "no": 4,
            "id": "K5_4",
            "text": "Guru TIK merasa bangga dengan profesinya sebagai guru",
            "evidences": [
              "Wawancara dengan guru TIK",
              "Mengikuti kegiatan guru dalam MGMP/Organisasi guru",
              "Foto kegiatan guru"
            ]
          }
        ]
      },
      {
        "number": 6,
        "code": "F",
        "domain": "SOSIAL",
        "title": "Bersikap inklusif, bertindak obyektif, serta tidak diskriminatif",
        "indicators": [
          {
            "no": 1,
            "id": "K6_1",
            "text": "Guru TIK memperlakukan semua peserta didik secara adil, memberikan perhatian dan bantuan sesuai kebutuhan masing-masing secara objektif",
            "evidences": [
              "Wawancara dengan peserta didik",
              "Dokumen supervisi pada kategori memeperhatikan semua peserta didik secara objektif"
            ]
          },
          {
            "no": 2,
            "id": "K6_2",
            "text": "Guru TIK sering berinteraksi dengan peserta didik dan tidak membatasi perhatiannya hanya pada kelompok tertentu (misalnya: peserta didik yang pandai, kaya, berasal dari daerah yang sama dengan guru).",
            "evidences": [
              "Wawancara dengan peserta didik",
              "Dokumen supervisi pada kategori memeperhatikan semua peserta didik secara objektif"
            ]
          },
          {
            "no": 3,
            "id": "K6_3",
            "text": "Guru TIK menjaga hubungan baik dan peduli dengan teman sejawat (bersifat inklusif), serta berkontribusi positif terhadap semua diskusi formal dan informal terkait dengan pekerjaannya",
            "evidences": [
              "Mengikuti kegiatan guru dalam MGMP/Organisai guru",
              "Foto kegiatan guru-guru",
              "Wawancara dengan guru /kepala madrasah"
            ]
          }
        ]
      },
      {
        "number": 7,
        "code": "G",
        "domain": "SOSIAL",
        "title": "Komunikasi dan kolaborasi dengan sesama guru, tenaga kependidikan, orang tua peserta didik, dan masyarakat",
        "indicators": [
          {
            "no": 1,
            "id": "K7_1",
            "text": "Guru TIK menyampaikan informasi tentang kemajuan, kesulitan, dan potensi peserta didik kepada orang tuanya",
            "evidences": [
              "Dokumen/catatan tentang laporan kemajuan/capaian kompetensi Peserta didik yang telah ditandatangani orang tua",
              "Wawancara dengan peserta didik dan atau komite madrasah"
            ]
          },
          {
            "no": 2,
            "id": "K7_2",
            "text": "Guru TIK ikut berperan aktif dalam kegiatan di luar pembimbingan TIK yang diselenggarakan oleh madrasah, komunitas profesi dan masyarakat serta dapat memberikan bukti keikutsertaannya",
            "evidences": [
              "Mengikuti kegiatan guru dalam MGMP/Organisai guru",
              "Daftar kehadiran kegiatan",
              "Foto kegiatan",
              "SK panitia/pengurus, surat tugas keikutsertaannya dalam kegiatan madrasah di luar program pembimbingan TIK"
            ]
          },
          {
            "no": 3,
            "id": "K7_3",
            "text": "Guru TIK memperhatikan madrasah sebagai bagian dari masyarakat, berkomunikasi dengan masyarakat sekitar",
            "evidences": [
              "Wawancara Komite madrasah"
            ]
          }
        ]
      },
      {
        "number": 8,
        "code": "H",
        "domain": "PROFESIONAL",
        "title": "Menguasai konsep, kompetensi, materi TIK, dan pembimbingan TIK.",
        "indicators": [
          {
            "no": 1,
            "id": "K8_1",
            "text": "Guru TIK melakukan analisis/pemetaan kompetensi TIK untuk mengidentifikasi materi TIK sesuai kebutuhan peserta didik",
            "evidences": [
              "Dokumen analisis/pemetaan kompetensi TIK",
              "Hasil analisis kebutuhan peserta didik (dokumen supervisi guru TIK)"
            ]
          },
          {
            "no": 2,
            "id": "K8_2",
            "text": "Guru TIK memberikan materi bimbingan sesuai dengan kebutuhan yang ditetapkan dalam program pembimbingan/rencana pembimbingan.",
            "evidences": [
              "Dokumen program bimbingan TIK",
              "RPL TIK",
              "Dokumen supervisi guru TIK"
            ]
          },
          {
            "no": 3,
            "id": "K8_3",
            "text": "Guru TIK memberikan materi bimbingan sesuai dengan sistematika keilmuan yang benar (konkret ke abstrak, sederhana ke kompleks, mudah ke sulit).",
            "evidences": [
              "Dokumen program bimbingan TIK",
              "RPL TIK",
              "Dokumen supervisi guru TIK",
              "Wawancara dengan guru TIK"
            ]
          },
          {
            "no": 4,
            "id": "K8_4",
            "text": "Guru TIK mengembangkan dan menyajikan materi pembimbingan untuk mencari, mengolah, menyimpan, menyajikan, serta menyebarkan data dan informasi dalam berbagai cara untuk mendukung kelancaran proses belajar peserta didik.",
            "evidences": [
              "RPL TIK",
              "Dokumen supervisi akademik guru TIK pada KBM TIK",
              "Wawancara dengan guru TIK"
            ]
          },
          {
            "no": 5,
            "id": "K8_5",
            "text": "Guru TIK menjawab atau merespons pertanyaan secara tepat dan benar sesuai dengan konsep keilmuan TIK",
            "evidences": [
              "RPL TIK",
              "Dokumen supervisi akademik guru TIK pada KBM TIK",
              "Wawancara dengan guru TIK"
            ]
          },
          {
            "no": 6,
            "id": "K8_6",
            "text": "Guru TIK mengaitkan materi bimbingan TIK dengan lingkungan dan kehidupan sehari-hari peserta didik serta kecakapan abad 21.",
            "evidences": [
              "Dokumen program bimbingan TIK",
              "RPL TIK (mengecek apakah sudah mengaitkan dengan lingkungan dan kehidupan sehari-hari peserta didik serta kecakapan abad 21)",
              "Wawancara dengan guru TIK"
            ]
          },
          {
            "no": 7,
            "id": "K8_7",
            "text": "Guru TIK menyertakan informasi yang tepat dan mutakhir di dalam perencanaan dan pelaksanaan bimbingan TIK",
            "evidences": [
              "Dokumen program bimbingan TIK",
              "RPL TIK (mengecek apakah sudah menyertakan informasi yang tepat dan mutakhir )",
              "Wawancara dengan guru TIK"
            ]
          },
          {
            "no": 8,
            "id": "K8_8",
            "text": "Guru TIK menguasai teknologi dan literasi digital, pendalaman pengetahuan dan kreasi pengetahuan TIK.",
            "evidences": [
              "Mengikuti kegiatan dalam mengembangkan kompetensi dalam pendalaman dan pengetahuan materi TIK (Mempunyai rencana PKB)",
              "Wawancara dengan guru/teman sejawat"
            ]
          }
        ]
      },
      {
        "number": 9,
        "code": "I",
        "domain": "PROFESIONAL",
        "title": "Fasilitas guru untuk pembelajaran berbasis TIK.",
        "indicators": [
          {
            "no": 1,
            "id": "K9_1",
            "text": "Guru TIK melaksanakan fasilitasi terhadap guru sesuai dengan kebutuhan atau tujuan fasilitasi yang direncanakan",
            "evidences": [
              "Dokumen program fasilitasi TIK",
              "Daftar hadir fasilitasi terhadap guru.",
              "Foto kegiatan",
              "Wawancara dengan guru TIK dalam fasilitas guru untuk pembelajaran berbasis TIK"
            ]
          },
          {
            "no": 2,
            "id": "K9_2",
            "text": "Guru TIK menyajikan materi TIK yang memenuhi kebutuhan guru lainnya dalam perencanaan pembelajaran, dalam penggunaan media pembelajaran dan sumber belajar, atau pengelolaan data dan laporan penilaian berbasis TIK.",
            "evidences": [
              "Dokumen program fasilitasi TIK",
              "Daftar hadir fasilitasi terhadap guru.",
              "Wawancara dengan guru sejawat"
            ]
          },
          {
            "no": 3,
            "id": "K9_3",
            "text": "Guru TIK memberikan fasilitasi sesuai dengan sistematika keilmuan (konkret ke abstrak, sederhana ke kompleks, mudah ke sulit).",
            "evidences": [
              "Dokumen program fasilitasi TIK",
              "Wawancara dengan guru sejawat",
              "Laporan kegiatan fasilits guru TIK"
            ]
          },
          {
            "no": 4,
            "id": "K9_4",
            "text": "Guru TIK menggunakan kegiatan belajar yang bervariasi selama proses fasilitasi",
            "evidences": [
              "Dokumen program fasilitasi TIK",
              "Wawancara dengan guru sejawat",
              "Laporan kegiatan fasilits guru TIK"
            ]
          },
          {
            "no": 5,
            "id": "K9_5",
            "text": "Guru TIK menggunakan pendekatan pembelajaran orang dewasa selama proses fasilitasi",
            "evidences": [
              "Dokumen program fasilitasi TIK",
              "Wawancara dengan guru sejawat",
              "Laporan kegiatan fasilits guru TIK"
            ]
          },
          {
            "no": 6,
            "id": "K9_6",
            "text": "Guru TIK melaksanakan fasilitasi secara individu atau kelompok",
            "evidences": [
              "Dokumen program fasilitasi TIK",
              "Wawancara dengan guru sejawat",
              "Daftar hadir kegiatan",
              "Foto kegiatan",
              "Laporan kegiatan fasilits guru TIK"
            ]
          },
          {
            "no": 7,
            "id": "K9_7",
            "text": "Guru TIK mengecek tingkat penguasaan materi oleh peserta fasilitasi sebelum melanjutkan ke pokok materi berikutnya.",
            "evidences": [
              "Wawancara dengan guru sejawat yang terfasilitasi",
              "Laporan kegiatan dan tindak lanjut (perkembangan tiap materi)"
            ]
          }
        ]
      },
      {
        "number": 10,
        "code": "J",
        "domain": "PROFESIONAL",
        "title": "Fasilitasi tenaga kependidikan untuk pengelolaan informasi administrasi madrasah berbasis TIK",
        "indicators": [
          {
            "no": 1,
            "id": "K10_1",
            "text": "Guru TIK melaksanakan fasilitasi terhadap guru sesuai dengan kebutuhan atau tujuan fasilitasi yang direncanakan.",
            "evidences": [
              "Dokumen program fasilitasi TIK",
              "Daftar hadir fasilitasi terhadap guru.",
              "Foto kegiatan",
              "Wawancara dengan tenaga kependidikan yang difasilitasi"
            ]
          },
          {
            "no": 2,
            "id": "K10_2",
            "text": "Guru TIK menyajikan materi TIK yang memenuhi kebutuhan guru lainnya dalam perencanaan pembelajaran, dalam penggunaan media pembelajaran dan sumber belajar, atau pengelolaan data dan laporan penilaian berbasis TIK",
            "evidences": [
              "Dokumen program fasilitasi TIK",
              "Wawancara dengan tenaga kependidikan",
              "Laporan kegiatan fasilits guru TIK"
            ]
          },
          {
            "no": 3,
            "id": "K10_3",
            "text": "Guru TIK memberikan fasilitasi sesuai dengan sistematika keilmuan (konkret ke abstrak, sederhana ke kompleks, mudah ke sulit).",
            "evidences": [
              "Dokumen program fasilitasi TIK",
              "Wawancara dengan tenaga kependidikan",
              "Laporan kegiatan fasilitas TIK bagi tenaga kependidikan"
            ]
          },
          {
            "no": 4,
            "id": "K10_4",
            "text": "Guru TIK menggunakan kegiatan belajar yang bervariasi selama proses fasilitasi",
            "evidences": [
              "Dokumen program fasilitasi TIK",
              "Wawancara dengan tenaga kependidikan",
              "Laporan kegiatan fasilitas TIK bagi tenaga kependidikan"
            ]
          },
          {
            "no": 5,
            "id": "K10_5",
            "text": "Guru TIK menggunakan pendekatan pembelajaran orang dewasa selama proses fasilitasi",
            "evidences": [
              "Dokumen program fasilitasi TIK",
              "Wawancara dengan tenaga kependidikan",
              "Laporan kegiatan fasilitas TIK bagi tenaga kependidikan"
            ]
          },
          {
            "no": 6,
            "id": "K10_6",
            "text": "Guru TIK melaksanakan fasilitasi secara individu atau kelompok",
            "evidences": [
              "Dokumen program fasilitasi TIK",
              "Wawancara dengan tenaga kependidikan",
              "Laporan kegiatan fasilitas TIK bagi tenaga kependidikan"
            ]
          },
          {
            "no": 7,
            "id": "K10_7",
            "text": "Guru TIK mengecek tingkat penguasaan materi oleh peserta fasilitasi sebelum melanjutkan ke pokok materi berikutnya.",
            "evidences": [
              "Wawancara dengan guru sejawat yang terfasilitasi",
              "Daftar Hadir kegiatan",
              "Laporan kegiatan dan tindak lanjut (perkembangan tiap materi)"
            ]
          }
        ]
      },
      {
        "number": 11,
        "code": "K",
        "domain": "PROFESIONAL",
        "title": "Melakukan dan melaporkan Evaluasi Program Pembimbingan dan Fasilit",
        "indicators": [
          {
            "no": 1,
            "id": "K11_1",
            "text": "Guru TIK melakukan evaluasi dan membuat laporan kegiatan pembimbingan TIK bagi peserta didik.",
            "evidences": [
              "Daftar nilai peserta didik",
              "Daftar catatan harian guru.",
              "Hasil wawancara dengan peserta didik",
              "Laporan kegiatan bimbingn TIK"
            ]
          },
          {
            "no": 2,
            "id": "K11_2",
            "text": "Guru TIK melakukan evaluasi dan membuat laporan kegiatan fasilitasi TIK bagi guru lain",
            "evidences": [
              "Daftar perkembangan peserta fasilitas TIK bagi guru lain (bisa berupa catatan guru TIK yang memfasilitasi guru lain)",
              "Laporan kegiatan fasilitasi TIK bagi guru lain"
            ]
          },
          {
            "no": 3,
            "id": "K11_3",
            "text": "Guru TIK melakukan evaluasi dan membuat laporan kegiatan fasilitasi tenaga kependidikan.",
            "evidences": [
              "Daftar perkembangan peserta fasilitas TIK bagi tenaga kependidikan (bisa berupa catatan guru TIK yang memfasilitasi tenaga kependidikan)",
              "Laporan kegiatan fasilitasi TIK bagi tenaga kependidikan."
            ]
          },
          {
            "no": 4,
            "id": "K11_4",
            "text": "Guru TIK menyusun program tindak lanjut berdasarkan hasil evaluasi",
            "evidences": [
              "Rencana tindak lanjut (rencana PKB)"
            ]
          }
        ]
      },
      {
        "number": 12,
        "code": "L",
        "domain": "PROFESIONAL",
        "title": "Mengembangkan keprofesionalan secara berkelanjutan dengan melakukan kegiatan yang reflektif",
        "indicators": [
          {
            "no": 1,
            "id": "K12_1",
            "text": "Guru TIK melakukan evaluasi diri di awal tahun pelajaran.",
            "evidences": [
              "Isian evaluasi diri",
              "Rencana tahunan kegiatan Pengembangan Keprofesian Berkelanjutan (PKB)",
              "Hasil Penilaian Kinerja Guru TIK tahun sebelumnya"
            ]
          },
          {
            "no": 2,
            "id": "K12_2",
            "text": "Guru T IK memiliki Catatan P e l a k s a n a a n Pembimbingan TIK bagi peserta didik.",
            "evidences": [
              "Catatan Pelaksanaan Pembimbingan bagi peserta didik",
              "Laporan kegiatan bimbingan TIK bagi peserta didik"
            ]
          },
          {
            "no": 3,
            "id": "K12_3",
            "text": "Guru TIK memiliki Catatan Pelaksanaan Fasilitasi bagi guru lain dan tenaga kependidikan.",
            "evidences": [
              "Catatan Pelaksanaan Pembimbingan bagi guru dan tenaga kependidikan",
              "Laporan kegiatan bimbingan TIK bagi guru dan tenaga kependidikan",
              "Foto kegiatan"
            ]
          },
          {
            "no": 4,
            "id": "K12_4",
            "text": "Guru TI K memanfaatkan h a s i l p e n i l a i a n k i n e r j a n y a sebagai dasar untuk merencanakan peningkatan mutu proses pembimbingan dan fasilitasi TIK terhadap peserta didik, guru dan tenaga kependidikan.",
            "evidences": [
              "Rencana program peningkatan mutu pembimbingan dan fasilitasi TIK terhadap peserta didik",
              "Rencana program peningkatan mutu pembimbingan dan fasilitasi TIK terhadap guru",
              "Rencana program peningkatan mutu pembimbingan dan fasilitasi TIK terhadap tenaga kependidikan"
            ]
          },
          {
            "no": 5,
            "id": "K12_5",
            "text": "Guru TIK mengaplikasikan pengalaman PKB dalam perencanaan, pelaksanaan, penilaian pembimbingan dan fasilitasi, dan tindak lanjutnya.",
            "evidences": [
              "Membuat perencanaan tindak lanjut dari bimbingan dan fasilitasi",
              "Wawancara dengan koordinator PKB"
            ]
          },
          {
            "no": 6,
            "id": "K12_6",
            "text": "Guru TIK aktif meningkatkan dan mengembangkan kompetensinya melalui berbagai kegiatan Pengembangan Keprofesian Berkelanjutan.",
            "evidences": [
              "Dokumen hasil/bukti keikutsertaannya dalam kegiatan Pengembangan Diri dan Publikasi Ilmiah/Karya Inovatif.",
              "Foto kegiatan"
            ]
          }
        ]
      }
    ]
  }
};

const ADDITIONAL_INSTRUMENTS = {
  "WAKA_AKADEMIK": {
    "code": "WAKA_AKADEMIK",
    "sheet": "WAKA AKAD",
    "label": "Wakil Kepala Madrasah Bidang Akademik",
    "short_label": "Waka Akademik",
    "max_score": 20,
    "competencies": [
      {
        "number": 1,
        "code": "A",
        "domain": "TUGAS TAMBAHAN",
        "title": "Kepribadian dan Sosial",
        "indicators": [
          {
            "no": 1,
            "id": "K1_1",
            "text": "Berakhlak mulia, mengembangkan budaya dan tradisi akhlak mulia, dan menjadi teladan bagi komunitas di madrasah.",
            "evidences": [
              "Daftar catatan harian guru.",
              "Hasil wawancara dengan guru dan peserta didik"
            ]
          },
          {
            "no": 2,
            "id": "K1_2",
            "text": "Melaksanakan tugas pokok dan fungsi sebagai wakil kepala madrasah dengan penuh kejujuran, ketulusan, komitmen, dan integritas.",
            "evidences": [
              "Daftar catatan harian guru.",
              "Hasil wawancara dengan guru"
            ]
          },
          {
            "no": 3,
            "id": "K1_3",
            "text": "Bersikap terbuka dalam melaksanakan tugas pokok dan fungsi sebagai wakil kepala madrasah",
            "evidences": [
              "Daftar catatan harian guru.",
              "Hasil wawancara dengan guru"
            ]
          },
          {
            "no": 4,
            "id": "K1_4",
            "text": "Mengendalikan diri dalam menghadapi masalah dan tantangan sebagai wakil kepala madrasah.",
            "evidences": [
              "Daftar catatan harian guru.",
              "Hasil wawancara dengan guru dan peserta didik"
            ]
          },
          {
            "no": 5,
            "id": "K1_5",
            "text": "Berpartisipasi dalam kegiatan sosial kemasyarakatan.",
            "evidences": [
              "Hasil wawancara dengan guru/warga sekitar",
              "Foto kegiatan"
            ]
          },
          {
            "no": 6,
            "id": "K1_6",
            "text": "Tanggap dan peduli terhadap kepentingan orang atau kelompok lain",
            "evidences": [
              "Daftar catatan harian guru.",
              "Hasil wawancara dengan guru"
            ]
          },
          {
            "no": 7,
            "id": "K1_7",
            "text": "Mengembangkan dan mengelola hubungan madrasah dengan pihak lain di luar madrasah dalam rangka mendapatkan dukungan ide, sumber belajar, dan pembiayaan madrasah.",
            "evidences": [
              "program kegiatan kerjasama",
              "foto kegiatan",
              "jadwal kegiatan",
              "laporan kegiatan"
            ]
          }
        ]
      },
      {
        "number": 2,
        "code": "B",
        "domain": "TUGAS TAMBAHAN",
        "title": "Kepemimpinan",
        "indicators": [
          {
            "no": 1,
            "id": "K2_1",
            "text": "Bertindak sesuai dengan visi dan misi madrasah",
            "evidences": [
              "Berita acara dan daftar hadir",
              "Visi misi yang telah ditetapkan oleh kamad"
            ]
          },
          {
            "no": 2,
            "id": "K2_2",
            "text": "Merumuskan tujuan yang menantang diri sendiri dan orang lain untuk mencapai standard yang tinggi",
            "evidences": [
              "Program kerja",
              "tujuan madrasah"
            ]
          },
          {
            "no": 3,
            "id": "K2_3",
            "text": "Mengembangkan madrasah menuju organisasi pembelajaran (learning organization)",
            "evidences": [
              "visi dan misi madrasah",
              "data prestasi madrasah",
              "data alumni",
              "RKJM"
            ]
          },
          {
            "no": 4,
            "id": "K2_4",
            "text": "Menciptakan budaya dan iklim madrasah yang kondusif dan inovatif bagi pembelajaran",
            "evidences": [
              "Rencana Pengembangan madrasah",
              "pengembangan budaya inovasi dan kreatifitas"
            ]
          },
          {
            "no": 5,
            "id": "K2_5",
            "text": "Memegang teguh tujuan Madrasah dengan menjadi contoh dan bertindak sebagai pemimpin pembelajaran",
            "evidences": [
              "tujuan madrasah",
              "hasil wawancara dengan guru dan peserta didik"
            ]
          },
          {
            "no": 6,
            "id": "K2_6",
            "text": "Melaksanakan kepemimpinan yang inspiratif",
            "evidences": [
              "program kegiatan",
              "hasil wawancara dengan guru dan peserta didik"
            ]
          },
          {
            "no": 7,
            "id": "K2_7",
            "text": "Membangun rasa saling percaya dan memfasilitasi kerja sama dalam rangka untuk menciptakan kolaborasi yang kuat diantara warga madrasah.",
            "evidences": [
              "SK pembagian tugas",
              "Struktur orgnisasi",
              "Uraian tugas dan fungsi"
            ]
          },
          {
            "no": 8,
            "id": "K2_8",
            "text": "Bekerja keras untuk mencapai keberhasilan madrasah sebagai organisasi pembelajar yang efektif",
            "evidences": [
              "Dokumen kurikulum",
              "Perangkat pembelajaran",
              "data prestasi peserta didik"
            ]
          },
          {
            "no": 9,
            "id": "K2_9",
            "text": "Mengembangan kurikulum dan kegiatan pembelajaran sesuai dengan visi, misi, dan tujuan Madrasah",
            "evidences": [
              "dokumen kurikulum",
              "kalender pendidikan .",
              "peraturan akdemik.",
              "buku notulen rapat"
            ]
          },
          {
            "no": 10,
            "id": "K2_10",
            "text": "Mengelola peserta didik dalam rangka pengembangan kapasitasnya secara optimal",
            "evidences": [
              "data prestasi madrasah 1 tahun terahir",
              "program ekstrakulikuler",
              "program unggulan madrasah"
            ]
          }
        ]
      },
      {
        "number": 3,
        "code": "C",
        "domain": "TUGAS TAMBAHAN",
        "title": "Pengembangan Madrasah",
        "indicators": [
          {
            "no": 1,
            "id": "K3_1",
            "text": "Terlibat aktif dalam penyusunan rencana pengembangan madrasah jangka panjang, menengah, dan pendek dalam rangka mencapai visi, misi, dan tujuan madrasah.",
            "evidences": [
              "Dokumen Evaluasi diri madrasah",
              "Dokumen RKJM dan RKT berbasis SDM"
            ]
          },
          {
            "no": 2,
            "id": "K3_2",
            "text": "Terlibat aktif dalam pengembangan struktur organisasi madrasah yang efektif dan efisien sesuai dengan kebutuhan.",
            "evidences": [
              "bagan / struktur organisasi.",
              "notulen rapat penyusunan struktur organisasi",
              "dokumen sosialisasi.",
              "daftar hadir"
            ]
          },
          {
            "no": 3,
            "id": "K3_3",
            "text": "Terlibat aktif dalam pelaksanaan pengembangan madrasah sesuai dengan rencana jangka panjang, menengah, dan jangka pendek Madrasah menuju tercapainya visi, misi, dan tujuan Madrasah",
            "evidences": [
              "Rencana Pengembangan Madrasah (RPM)",
              "Visi, misi",
              "RKJM",
              "Dokumen hasil kegiatan pengembangan madrasah"
            ]
          },
          {
            "no": 4,
            "id": "K3_4",
            "text": "Terlibat aktif dalam pelaksanaan mewujudkan peningkatan kinerja sekolah yang signifikan sesuai dengan visi, misi, tujuan sekolah dan standard nasional pendidikan.",
            "evidences": [
              "visi madrasah.",
              "misi madrasah.",
              "tujuan.",
              "dokumen analisis 8 SNP"
            ]
          },
          {
            "no": 5,
            "id": "K3_5",
            "text": "Terlibat aktif dalam pelaksanaan monitoring, evaluasi, dan pelaporan pelaksanaan program kegiatan madrasah dengan prosedur yang tepat",
            "evidences": [
              "Dokumen pelaksanaan monitoring dan evaluasi yang sesuai"
            ]
          },
          {
            "no": 6,
            "id": "K3_6",
            "text": "Terlibat aktif dalam pelaksanaan proses perencanaan dan tindak lanjut hasil monitoring, evaluasi, dan pelaporan.",
            "evidences": [
              "Dokumen laporan pelaksanaan monitoring dan evaluasi"
            ]
          },
          {
            "no": 7,
            "id": "K3_7",
            "text": "Terlibat aktif dalam pelaksanaan penelitian tindakan Madrasah dalam rangka meningkatkan kinerja madrasah.",
            "evidences": [
              "Dokumen karya tulis ilmiah/karya inovatif"
            ]
          }
        ]
      },
      {
        "number": 4,
        "code": "D",
        "domain": "TUGAS TAMBAHAN",
        "title": "Kewirausahaan",
        "indicators": [
          {
            "no": 1,
            "id": "K4_1",
            "text": "Menciptakan inovasi yang bermanfaat bagi pengembangan madrasah",
            "evidences": [
              "Program pengembangan kewirausahaan",
              "Profil madrasah",
              "Pengembangan pembudayaan inovasi dan kreatifitas"
            ]
          },
          {
            "no": 2,
            "id": "K4_2",
            "text": "Memiliki motivasi yang kuat untuk sukses dalam melaksanakan tugas pokok dan fungsinya sebagai pemimpin pembelajaran",
            "evidences": [
              "Forum komunikasi dengan lembaga pendidikan lain dan orang tua",
              "foto-foto kegiatan",
              "Komunitas/forum kegiatan yang diikuti"
            ]
          },
          {
            "no": 3,
            "id": "K4_3",
            "text": "Memotivasi warga Madrasah untuk sukses dalam melaksanakan tugas pokok dan fungsinya masing-masing",
            "evidences": [
              "Forum komunikasi dengan lembaga pendidikan lain dan orang tua",
              "foto-foto kegiatan",
              "Komunitas/forum kegiatan yang diikuti"
            ]
          },
          {
            "no": 4,
            "id": "K4_4",
            "text": "Pantang menyerah dan selalu mencari solusi terbaik dalam menghadapi kendala yang dihadapi madrasah",
            "evidences": [
              "Rencana pengembangan kewirausahaan",
              "laporan pelaksanaan dan hasil program pengembangan unit produksi kewirausahaan"
            ]
          },
          {
            "no": 5,
            "id": "K4_5",
            "text": "Menerapkan nilai dan prinsip-prinsip kewirausahaan dalam mengembangkan madrasah",
            "evidences": [
              "Program pengembangan unit produksi kewirausahaan",
              "laporan hasil evaluasi program pengembangan kewirausahaan"
            ]
          }
        ]
      },
      {
        "number": 5,
        "code": "E",
        "domain": "TUGAS TAMBAHAN",
        "title": "Bidang Tugas Wakamad (Bidang Akademik)",
        "indicators": [
          {
            "no": 1,
            "id": "K5_1",
            "text": "Mengelola dan mendayagunakan guru dan tenaga kependidikan secara optimal",
            "evidences": [
              "SK Pembagian tugas pendidik dan tenaga kependidikan",
              "Uraian pembagian tugas"
            ]
          },
          {
            "no": 2,
            "id": "K5_2",
            "text": "Menyusun program akademik dan mengelola pelaksanaannya secara efektif, efesien dan sesuai dengan visi dan misi madrasah",
            "evidences": [
              "Program supervisi akademik",
              "Instrument supervise akademik",
              "Jadwal supervisi pembelajaran"
            ]
          },
          {
            "no": 3,
            "id": "K5_3",
            "text": "Menyusun program, melaksanakan, menilai dan menindaklanjuti kegiatan supervisi akademik dengan menggunakan pendekatan dan teknik supervisi yang tepat. dalam rangka peningkatan profesionalisme guru",
            "evidences": [
              "laporan hasil supervisi pembelajaran",
              "catatan rekomendasi hasil supervisi",
              "rencana tindak lanjut hasil supervisi"
            ]
          }
        ]
      }
    ]
  },
  "WAKA_KESISWAAN": {
    "code": "WAKA_KESISWAAN",
    "sheet": "WAKA KESIS",
    "label": "Wakil Kepala Madrasah Bidang Kesiswaan",
    "short_label": "Waka Kesiswaan",
    "max_score": 20,
    "competencies": [
      {
        "number": 1,
        "code": "A",
        "domain": "TUGAS TAMBAHAN",
        "title": "Kepribadian dan Sosial",
        "indicators": [
          {
            "no": 1,
            "id": "K1_1",
            "text": "Berakhlak mulia, mengembangkan budaya dan tradisi akhlak mulia, dan menjadi teladan bagi komunitas di madrasah.",
            "evidences": [
              "Daftar catatan harian guru.",
              "Hasil wawancara dengan guru dan peserta didik"
            ]
          },
          {
            "no": 2,
            "id": "K1_2",
            "text": "Melaksanakan tugas pokok dan fungsi sebagai wakil kepala madrasah dengan penuh kejujuran, ketulusan, komitmen, dan integritas.",
            "evidences": [
              "Daftar catatan harian guru.",
              "Hasil wawancara dengan guru"
            ]
          },
          {
            "no": 3,
            "id": "K1_3",
            "text": "Bersikap terbuka dalam melaksanakan tugas pokok dan fungsi sebagai wakil kepala madrasah",
            "evidences": [
              "Daftar catatan harian guru.",
              "Hasil wawancara dengan guru"
            ]
          },
          {
            "no": 4,
            "id": "K1_4",
            "text": "Mengendalikan diri dalam menghadapi masalah dan tantangan sebagai wakil kepala madrasah.",
            "evidences": [
              "Daftar catatan harian guru.",
              "Hasil wawancara dengan guru dan peserta didik"
            ]
          },
          {
            "no": 5,
            "id": "K1_5",
            "text": "Berpartisipasi dalam kegiatan sosial kemasyarakatan.",
            "evidences": [
              "Hasil wawancara dengan guru/warga sekitar",
              "Foto kegiatan"
            ]
          },
          {
            "no": 6,
            "id": "K1_6",
            "text": "Tanggap dan peduli terhadap kepentingan orang atau kelompok lain",
            "evidences": [
              "Daftar catatan harian guru.",
              "Hasil wawancara dengan guru"
            ]
          },
          {
            "no": 7,
            "id": "K1_7",
            "text": "Mengembangkan dan mengelola hubungan madrasah dengan pihak lain di luar madrasah dalam rangka mendapatkan dukungan ide, sumber belajar, dan pembiayaan madrasah.",
            "evidences": [
              "program kegiatan kerjasama",
              "foto kegiatan",
              "jadwal kegiatan",
              "laporan kegiatan"
            ]
          }
        ]
      },
      {
        "number": 2,
        "code": "B",
        "domain": "TUGAS TAMBAHAN",
        "title": "Kepemimpinan",
        "indicators": [
          {
            "no": 1,
            "id": "K2_1",
            "text": "Bertindak sesuai dengan visi dan misi madrasah",
            "evidences": [
              "Berita acara dan daftar hadir",
              "Visi misi yang telah ditetapkan oleh kamad"
            ]
          },
          {
            "no": 2,
            "id": "K2_2",
            "text": "Merumuskan tujuan yang menantang diri sendiri dan orang lain untuk mencapai standard yang tinggi",
            "evidences": [
              "Program kerja",
              "tujuan madrasah"
            ]
          },
          {
            "no": 3,
            "id": "K2_3",
            "text": "Mengembangkan madrasah menuju organisasi pembelajaran (learning organization)",
            "evidences": [
              "visi dan misi madrasah",
              "data prestasi madrasah",
              "data alumni",
              "RKJM"
            ]
          },
          {
            "no": 4,
            "id": "K2_4",
            "text": "Menciptakan budaya dan iklim madrasah yang kondusif dan inovatif bagi pembelajaran",
            "evidences": [
              "Rencana Pengembangan madrasah",
              "pengembangan budaya inovasi dan kreatifitas"
            ]
          },
          {
            "no": 5,
            "id": "K2_5",
            "text": "Memegang teguh tujuan Madrasah dengan menjadi contoh dan bertindak sebagai pemimpin pembelajaran",
            "evidences": [
              "tujuan madrasah",
              "hasil wawancara dengan guru dan peserta didik"
            ]
          },
          {
            "no": 6,
            "id": "K2_6",
            "text": "Melaksanakan kepemimpinan yang inspiratif",
            "evidences": [
              "program kegiatan",
              "hasil wawancara dengan guru dan peserta didik"
            ]
          },
          {
            "no": 7,
            "id": "K2_7",
            "text": "Membangun rasa saling percaya dan memfasilitasi kerja sama dalam rangka untuk menciptakan kolaborasi yang kuat diantara warga madrasah.",
            "evidences": [
              "SK pembagian tugas",
              "Struktur orgnisasi",
              "Uraian tugas dan fungsi"
            ]
          },
          {
            "no": 8,
            "id": "K2_8",
            "text": "Bekerja keras untuk mencapai keberhasilan madrasah sebagai organisasi pembelajar yang efektif",
            "evidences": [
              "Dokumen kurikulum",
              "Perangkat pembelajaran",
              "data prestasi peserta didik"
            ]
          },
          {
            "no": 9,
            "id": "K2_9",
            "text": "Mengembangan kurikulum dan kegiatan pembelajaran sesuai dengan visi, misi, dan tujuan Madrasah",
            "evidences": [
              "dokumen kurikulum",
              "kalender pendidikan .",
              "peraturan akdemik.",
              "buku notulen rapat"
            ]
          },
          {
            "no": 10,
            "id": "K2_10",
            "text": "Mengelola peserta didik dalam rangka pengembangan kapasitasnya secara optimal",
            "evidences": [
              "data prestasi madrasah 1 tahun terahir",
              "program ekstrakulikuler",
              "program unggulan madrasah"
            ]
          }
        ]
      },
      {
        "number": 3,
        "code": "C",
        "domain": "TUGAS TAMBAHAN",
        "title": "Pengembangan Madrasah",
        "indicators": [
          {
            "no": 1,
            "id": "K3_1",
            "text": "Terlibat aktif dalam penyusunan rencana pengembangan madrasah jangka panjang, menengah, dan pendek dalam rangka mencapai visi, misi, dan tujuan madrasah.",
            "evidences": [
              "Dokumen Evaluasi diri madrasah",
              "Dokumen RKJM dan RKT berbasis SDM"
            ]
          },
          {
            "no": 2,
            "id": "K3_2",
            "text": "Terlibat aktif dalam pengembangan struktur organisasi madrasah yang efektif dan efisien sesuai dengan kebutuhan.",
            "evidences": [
              "bagan / struktur organisasi.",
              "notulen rapat penyusunan struktur organisasi",
              "dokumen sosialisasi.",
              "daftar hadir"
            ]
          },
          {
            "no": 3,
            "id": "K3_3",
            "text": "Terlibat aktif dalam pelaksanaan pengembangan madrasah sesuai dengan rencana jangka panjang, menengah, dan jangka pendek Madrasah menuju tercapainya visi, misi, dan tujuan Madrasah",
            "evidences": [
              "Rencana Pengembangan Madrasah (RPM)",
              "Visi, misi",
              "RKJM",
              "Dokumen hasil kegiatan pengembangan madrasah"
            ]
          },
          {
            "no": 4,
            "id": "K3_4",
            "text": "Terlibat aktif dalam pelaksanaan mewujudkan peningkatan kinerja sekolah yang signifikan sesuai dengan visi, misi, tujuan sekolah dan standard nasional pendidikan.",
            "evidences": [
              "visi madrasah.",
              "misi madrasah.",
              "tujuan.",
              "dokumen analisis 8 SNP"
            ]
          },
          {
            "no": 5,
            "id": "K3_5",
            "text": "Terlibat aktif dalam pelaksanaan monitoring, evaluasi, dan pelaporan pelaksanaan program kegiatan madrasah dengan prosedur yang tepat",
            "evidences": [
              "Dokumen pelaksanaan monitoring dan evaluasi yang sesuai"
            ]
          },
          {
            "no": 6,
            "id": "K3_6",
            "text": "Terlibat aktif dalam pelaksanaan proses perencanaan dan tindak lanjut hasil monitoring, evaluasi, dan pelaporan.",
            "evidences": [
              "Dokumen laporan pelaksanaan monitoring dan evaluasi"
            ]
          },
          {
            "no": 7,
            "id": "K3_7",
            "text": "Terlibat aktif dalam pelaksanaan penelitian tindakan Madrasah dalam rangka meningkatkan kinerja madrasah.",
            "evidences": [
              "Dokumen karya tulis ilmiah/karya inovatif"
            ]
          }
        ]
      },
      {
        "number": 4,
        "code": "D",
        "domain": "TUGAS TAMBAHAN",
        "title": "Kewirausahaan",
        "indicators": [
          {
            "no": 1,
            "id": "K4_1",
            "text": "Menciptakan inovasi yang bermanfaat bagi pengembangan madrasah",
            "evidences": [
              "Program pengembangan kewirausahaan",
              "Profil madrasah",
              "Pengembangan pembudayaan inovasi dan kreatifitas"
            ]
          },
          {
            "no": 2,
            "id": "K4_2",
            "text": "Memiliki motivasi yang kuat untuk sukses dalam melaksanakan tugas pokok dan fungsinya sebagai pemimpin pembelajaran",
            "evidences": [
              "Forum komunikasi dengan lembaga pendidikan lain dan orang tua",
              "foto-foto kegiatan",
              "Komunitas/forum kegiatan yang diikuti"
            ]
          },
          {
            "no": 3,
            "id": "K4_3",
            "text": "Memotivasi warga Madrasah untuk sukses dalam melaksanakan tugas pokok dan fungsinya masing-masing",
            "evidences": [
              "Forum komunikasi dengan lembaga pendidikan lain dan orang tua",
              "foto-foto kegiatan",
              "Komunitas/forum kegiatan yang diikuti"
            ]
          },
          {
            "no": 4,
            "id": "K4_4",
            "text": "Pantang menyerah dan selalu mencari solusi terbaik dalam menghadapi kendala yang dihadapi madrasah",
            "evidences": [
              "Rencana pengembangan kewirausahaan",
              "laporan pelaksanaan dan hasil program pengembangan unit produksi kewirausahaan"
            ]
          },
          {
            "no": 5,
            "id": "K4_5",
            "text": "Menerapkan nilai dan prinsip-prinsip kewirausahaan dalam mengembangkan madrasah",
            "evidences": [
              "Program pengembangan unit produksi kewirausahaan",
              "laporan hasil evaluasi program pengembangan kewirausahaan"
            ]
          }
        ]
      },
      {
        "number": 5,
        "code": "E",
        "domain": "TUGAS TAMBAHAN",
        "title": "Bidang Tugas Wakamad (Bidang Kesiswaan)",
        "indicators": [
          {
            "no": 1,
            "id": "K5_1",
            "text": "Mengelola peserta didik dalam rangka pengembangan kapasitasnya secara optimal sesuai minat dan bakat masing- masing",
            "evidences": [
              "SK Pembina kesiswaan dan ektrakurikuler",
              "Uraian pembagian tugas"
            ]
          },
          {
            "no": 2,
            "id": "K5_2",
            "text": "Mengelola layanan-layanan khusus madrasah dalam mendukung kegiatan pembelajaran dan kegiatan peserta didik di madrasah",
            "evidences": [
              "SK Pengurus OSIS",
              "Struktur organisasi OSIS",
              "Uraian pembagian tugas",
              "Program kerja",
              "Jadwal kegiatan ktrakurikuler"
            ]
          },
          {
            "no": 3,
            "id": "K5_3",
            "text": "Melaksanakan bimbingan kegiatan kepeserta didikan menegakan disiplin dan tata tertib peserta didik",
            "evidences": [
              "laporan hasil kegiatan kesiswaan",
              "Dokumen hasil kegiatan",
              "Data prestasi siswa baik kurikuler maupun ekrakurikuler"
            ]
          }
        ]
      }
    ]
  },
  "WAKA_SARPRAS": {
    "code": "WAKA_SARPRAS",
    "sheet": "WAKA SRPRS",
    "label": "Wakil Kepala Madrasah Bidang Sarana & Prasarana",
    "short_label": "Waka Sarpras",
    "max_score": 20,
    "competencies": [
      {
        "number": 1,
        "code": "A",
        "domain": "TUGAS TAMBAHAN",
        "title": "Kepribadian dan Sosial",
        "indicators": [
          {
            "no": 1,
            "id": "K1_1",
            "text": "Berakhlak mulia, mengembangkan budaya dan tradisi akhlak mulia, dan menjadi teladan bagi komunitas di madrasah.",
            "evidences": [
              "Daftar catatan harian guru.",
              "Hasil wawancara dengan guru dan peserta didik"
            ]
          },
          {
            "no": 2,
            "id": "K1_2",
            "text": "Melaksanakan tugas pokok dan fungsi sebagai wakil kepala madrasah dengan penuh kejujuran, ketulusan, komitmen, dan integritas.",
            "evidences": [
              "Daftar catatan harian guru.",
              "Hasil wawancara dengan guru"
            ]
          },
          {
            "no": 3,
            "id": "K1_3",
            "text": "Bersikap terbuka dalam melaksanakan tugas pokok dan fungsi sebagai wakil kepala madrasah",
            "evidences": [
              "Daftar catatan harian guru.",
              "Hasil wawancara dengan guru"
            ]
          },
          {
            "no": 4,
            "id": "K1_4",
            "text": "Mengendalikan diri dalam menghadapi masalah dan tantangan sebagai wakil kepala madrasah.",
            "evidences": [
              "Daftar catatan harian guru.",
              "Hasil wawancara dengan guru dan peserta didik"
            ]
          },
          {
            "no": 5,
            "id": "K1_5",
            "text": "Berpartisipasi dalam kegiatan sosial kemasyarakatan.",
            "evidences": [
              "Hasil wawancara dengan guru/warga sekitar",
              "Foto kegiatan"
            ]
          },
          {
            "no": 6,
            "id": "K1_6",
            "text": "Tanggap dan peduli terhadap kepentingan orang atau kelompok lain",
            "evidences": [
              "Daftar catatan harian guru.",
              "Hasil wawancara dengan guru"
            ]
          },
          {
            "no": 7,
            "id": "K1_7",
            "text": "Mengembangkan dan mengelola hubungan madrasah dengan pihak lain di luar madrasah dalam rangka mendapatkan dukungan ide, sumber belajar, dan pembiayaan madrasah.",
            "evidences": [
              "program kegiatan kerjasama",
              "foto kegiatan",
              "jadwal kegiatan",
              "laporan kegiatan"
            ]
          }
        ]
      },
      {
        "number": 2,
        "code": "B",
        "domain": "TUGAS TAMBAHAN",
        "title": "Kepemimpinan",
        "indicators": [
          {
            "no": 1,
            "id": "K2_1",
            "text": "Bertindak sesuai dengan visi dan misi madrasah",
            "evidences": [
              "Berita acara dan daftar hadir",
              "Visi misi yang telah ditetapkan oleh kamad"
            ]
          },
          {
            "no": 2,
            "id": "K2_2",
            "text": "Merumuskan tujuan yang menantang diri sendiri dan orang lain untuk mencapai standard yang tinggi",
            "evidences": [
              "Program kerja",
              "tujuan madrasah"
            ]
          },
          {
            "no": 3,
            "id": "K2_3",
            "text": "Mengembangkan madrasah menuju organisasi pembelajaran (learning organization)",
            "evidences": [
              "visi dan misi madrasah",
              "data prestasi madrasah",
              "data alumni",
              "RKJM"
            ]
          },
          {
            "no": 4,
            "id": "K2_4",
            "text": "Menciptakan budaya dan iklim madrasah yang kondusif dan inovatif bagi pembelajaran",
            "evidences": [
              "Rencana Pengembangan madrasah",
              "pengembangan budaya inovasi dan kreatifitas"
            ]
          },
          {
            "no": 5,
            "id": "K2_5",
            "text": "Memegang teguh tujuan Madrasah dengan menjadi contoh dan bertindak sebagai pemimpin pembelajaran",
            "evidences": [
              "tujuan madrasah",
              "hasil wawancara dengan guru dan peserta didik"
            ]
          },
          {
            "no": 6,
            "id": "K2_6",
            "text": "Melaksanakan kepemimpinan yang inspiratif",
            "evidences": [
              "program kegiatan",
              "hasil wawancara dengan guru dan peserta didik"
            ]
          },
          {
            "no": 7,
            "id": "K2_7",
            "text": "Membangun rasa saling percaya dan memfasilitasi kerja sama dalam rangka untuk menciptakan kolaborasi yang kuat diantara warga madrasah.",
            "evidences": [
              "SK pembagian tugas",
              "Struktur orgnisasi",
              "Uraian tugas dan fungsi"
            ]
          },
          {
            "no": 8,
            "id": "K2_8",
            "text": "Bekerja keras untuk mencapai keberhasilan madrasah sebagai organisasi pembelajar yang efektif",
            "evidences": [
              "Dokumen kurikulum",
              "Perangkat pembelajaran",
              "data prestasi peserta didik"
            ]
          },
          {
            "no": 9,
            "id": "K2_9",
            "text": "Mengembangan kurikulum dan kegiatan pembelajaran sesuai dengan visi, misi, dan tujuan Madrasah",
            "evidences": [
              "dokumen kurikulum",
              "kalender pendidikan .",
              "peraturan akdemik.",
              "buku notulen rapat"
            ]
          },
          {
            "no": 10,
            "id": "K2_10",
            "text": "Mengelola peserta didik dalam rangka pengembangan kapasitasnya secara optimal",
            "evidences": [
              "data prestasi madrasah 1 tahun terahir",
              "program ekstrakulikuler",
              "program unggulan madrasah"
            ]
          }
        ]
      },
      {
        "number": 3,
        "code": "C",
        "domain": "TUGAS TAMBAHAN",
        "title": "Pengembangan Madrasah",
        "indicators": [
          {
            "no": 1,
            "id": "K3_1",
            "text": "Terlibat aktif dalam penyusunan rencana pengembangan madrasah jangka panjang, menengah, dan pendek dalam rangka mencapai visi, misi, dan tujuan madrasah.",
            "evidences": [
              "Dokumen Evaluasi diri madrasah",
              "Dokumen RKJM dan RKT berbasis SDM"
            ]
          },
          {
            "no": 2,
            "id": "K3_2",
            "text": "Terlibat aktif dalam pengembangan struktur organisasi madrasah yang efektif dan efisien sesuai dengan kebutuhan.",
            "evidences": [
              "bagan / struktur organisasi.",
              "notulen rapat penyusunan struktur organisasi",
              "dokumen sosialisasi.",
              "daftar hadir"
            ]
          },
          {
            "no": 3,
            "id": "K3_3",
            "text": "Terlibat aktif dalam pelaksanaan pengembangan madrasah sesuai dengan rencana jangka panjang, menengah, dan jangka pendek Madrasah menuju tercapainya visi, misi, dan tujuan Madrasah",
            "evidences": [
              "Rencana Pengembangan Madrasah (RPM)",
              "Visi, misi",
              "RKJM",
              "Dokumen hasil kegiatan pengembangan madrasah"
            ]
          },
          {
            "no": 4,
            "id": "K3_4",
            "text": "Terlibat aktif dalam pelaksanaan mewujudkan peningkatan kinerja sekolah yang signifikan sesuai dengan visi, misi, tujuan sekolah dan standard nasional pendidikan.",
            "evidences": [
              "visi madrasah.",
              "misi madrasah.",
              "tujuan.",
              "dokumen analisis 8 SNP"
            ]
          },
          {
            "no": 5,
            "id": "K3_5",
            "text": "Terlibat aktif dalam pelaksanaan monitoring, evaluasi, dan pelaporan pelaksanaan program kegiatan madrasah dengan prosedur yang tepat",
            "evidences": [
              "Dokumen pelaksanaan monitoring dan evaluasi yang sesuai"
            ]
          },
          {
            "no": 6,
            "id": "K3_6",
            "text": "Terlibat aktif dalam pelaksanaan proses perencanaan dan tindak lanjut hasil monitoring, evaluasi, dan pelaporan.",
            "evidences": [
              "Dokumen laporan pelaksanaan monitoring dan evaluasi"
            ]
          },
          {
            "no": 7,
            "id": "K3_7",
            "text": "Terlibat aktif dalam pelaksanaan penelitian tindakan Madrasah dalam rangka meningkatkan kinerja madrasah.",
            "evidences": [
              "Dokumen karya tulis ilmiah/karya inovatif"
            ]
          }
        ]
      },
      {
        "number": 4,
        "code": "D",
        "domain": "TUGAS TAMBAHAN",
        "title": "Kewirausahaan",
        "indicators": [
          {
            "no": 1,
            "id": "K4_1",
            "text": "Menciptakan inovasi yang bermanfaat bagi pengembangan madrasah",
            "evidences": [
              "Program pengembangan kewirausahaan",
              "Profil madrasah",
              "Pengembangan pembudayaan inovasi dan kreatifitas"
            ]
          },
          {
            "no": 2,
            "id": "K4_2",
            "text": "Memiliki motivasi yang kuat untuk sukses dalam melaksanakan tugas pokok dan fungsinya sebagai pemimpin pembelajaran",
            "evidences": [
              "Forum komunikasi dengan lembaga pendidikan lain dan orang tua",
              "foto-foto kegiatan",
              "Komunitas/forum kegiatan yang diikuti"
            ]
          },
          {
            "no": 3,
            "id": "K4_3",
            "text": "Memotivasi warga Madrasah untuk sukses dalam melaksanakan tugas pokok dan fungsinya masing-masing",
            "evidences": [
              "Forum komunikasi dengan lembaga pendidikan lain dan orang tua",
              "foto-foto kegiatan",
              "Komunitas/forum kegiatan yang diikuti"
            ]
          },
          {
            "no": 4,
            "id": "K4_4",
            "text": "Pantang menyerah dan selalu mencari solusi terbaik dalam menghadapi kendala yang dihadapi madrasah",
            "evidences": [
              "Rencana pengembangan kewirausahaan",
              "laporan pelaksanaan dan hasil program pengembangan unit produksi kewirausahaan"
            ]
          },
          {
            "no": 5,
            "id": "K4_5",
            "text": "Menerapkan nilai dan prinsip-prinsip kewirausahaan dalam mengembangkan madrasah",
            "evidences": [
              "Program pengembangan unit produksi kewirausahaan",
              "laporan hasil evaluasi program pengembangan kewirausahaan"
            ]
          }
        ]
      },
      {
        "number": 5,
        "code": "E",
        "domain": "TUGAS TAMBAHAN",
        "title": "Bidang Tugas Wakamad (Bidang Sarana dan Prasarana)",
        "indicators": [
          {
            "no": 1,
            "id": "K5_1",
            "text": "Mengelola dan mendayagunakan sarana dan prasarana madrasah secara optimal untuk kepentingan pembelajaran",
            "evidences": [
              "Menyusun program pengelolaan dan pendayagunaan sanpras",
              "Catatan harian pengelolaan dan pendayagunaan sanpras"
            ]
          },
          {
            "no": 2,
            "id": "K5_2",
            "text": "Mengelola lingkungan madrasah yang menjamin keamanan, keselamatan, dan kesehatan",
            "evidences": [
              "Membuat program K 3.",
              "Memantau pelaksanaan K 3",
              "Melaporkan kegiatan K3"
            ]
          },
          {
            "no": 3,
            "id": "K5_3",
            "text": "Mengelola sarana sistem informasi madrasah dalam mendukung penyusunan program dan pengambilan keputusan",
            "evidences": [
              "pengelolaan dan fasilitas SIM",
              "surat tugas pengelola SIM",
              "pelaporan data dan informasi",
              ". program promosi dan informasi",
              "observasi dan wawancara"
            ]
          }
        ]
      }
    ]
  },
  "WAKA_HUMAS": {
    "code": "WAKA_HUMAS",
    "sheet": "WAKA HUMAS",
    "label": "Wakil Kepala Madrasah Bidang Humas",
    "short_label": "Waka Humas",
    "max_score": 20,
    "competencies": [
      {
        "number": 1,
        "code": "A",
        "domain": "TUGAS TAMBAHAN",
        "title": "Kepribadian dan Sosial",
        "indicators": [
          {
            "no": 1,
            "id": "K1_1",
            "text": "Berakhlak mulia, mengembangkan budaya dan tradisi akhlak mulia, dan menjadi teladan bagi komunitas di madrasah.",
            "evidences": [
              "Daftar catatan harian guru.",
              "Hasil wawancara dengan guru dan peserta didik"
            ]
          },
          {
            "no": 2,
            "id": "K1_2",
            "text": "Melaksanakan tugas pokok dan fungsi sebagai wakil kepala madrasah dengan penuh kejujuran, ketulusan, komitmen, dan integritas.",
            "evidences": [
              "Daftar catatan harian guru.",
              "Hasil wawancara dengan guru"
            ]
          },
          {
            "no": 3,
            "id": "K1_3",
            "text": "Bersikap terbuka dalam melaksanakan tugas pokok dan fungsi sebagai wakil kepala madrasah",
            "evidences": [
              "Daftar catatan harian guru.",
              "Hasil wawancara dengan guru"
            ]
          },
          {
            "no": 4,
            "id": "K1_4",
            "text": "Mengendalikan diri dalam menghadapi masalah dan tantangan sebagai wakil kepala madrasah.",
            "evidences": [
              "Daftar catatan harian guru.",
              "Hasil wawancara dengan guru dan peserta didik"
            ]
          },
          {
            "no": 5,
            "id": "K1_5",
            "text": "Berpartisipasi dalam kegiatan sosial kemasyarakatan.",
            "evidences": [
              "Hasil wawancara dengan guru/warga sekitar",
              "Foto kegiatan"
            ]
          },
          {
            "no": 6,
            "id": "K1_6",
            "text": "Tanggap dan peduli terhadap kepentingan orang atau kelompok lain",
            "evidences": [
              "Daftar catatan harian guru.",
              "Hasil wawancara dengan guru"
            ]
          },
          {
            "no": 7,
            "id": "K1_7",
            "text": "Mengembangkan dan mengelola hubungan madrasah dengan pihak lain di luar madrasah dalam rangka mendapatkan dukungan ide, sumber belajar, dan pembiayaan madrasah.",
            "evidences": [
              "program kegiatan kerjasama",
              "foto kegiatan",
              "jadwal kegiatan",
              "laporan kegiatan"
            ]
          }
        ]
      },
      {
        "number": 2,
        "code": "B",
        "domain": "TUGAS TAMBAHAN",
        "title": "Kepemimpinan",
        "indicators": [
          {
            "no": 1,
            "id": "K2_1",
            "text": "Bertindak sesuai dengan visi dan misi madrasah",
            "evidences": [
              "Berita acara dan daftar hadir",
              "Visi misi yang telah ditetapkan oleh kamad"
            ]
          },
          {
            "no": 2,
            "id": "K2_2",
            "text": "Merumuskan tujuan yang menantang diri sendiri dan orang lain untuk mencapai standard yang tinggi",
            "evidences": [
              "Program kerja",
              "tujuan madrasah"
            ]
          },
          {
            "no": 3,
            "id": "K2_3",
            "text": "Mengembangkan madrasah menuju organisasi pembelajaran (learning organization)",
            "evidences": [
              "visi dan misi madrasah",
              "data prestasi madrasah",
              "data alumni",
              "RKJM"
            ]
          },
          {
            "no": 4,
            "id": "K2_4",
            "text": "Menciptakan budaya dan iklim madrasah yang kondusif dan inovatif bagi pembelajaran",
            "evidences": [
              "Rencana Pengembangan madrasah",
              "pengembangan budaya inovasi dan kreatifitas"
            ]
          },
          {
            "no": 5,
            "id": "K2_5",
            "text": "Memegang teguh tujuan Madrasah dengan menjadi contoh dan bertindak sebagai pemimpin pembelajaran",
            "evidences": [
              "tujuan madrasah",
              "hasil wawancara dengan guru dan peserta didik"
            ]
          },
          {
            "no": 6,
            "id": "K2_6",
            "text": "Melaksanakan kepemimpinan yang inspiratif",
            "evidences": [
              "program kegiatan",
              "hasil wawancara dengan guru dan peserta didik"
            ]
          },
          {
            "no": 7,
            "id": "K2_7",
            "text": "Membangun rasa saling percaya dan memfasilitasi kerja sama dalam rangka untuk menciptakan kolaborasi yang kuat diantara warga madrasah.",
            "evidences": [
              "SK pembagian tugas",
              "Struktur orgnisasi",
              "Uraian tugas dan fungsi"
            ]
          },
          {
            "no": 8,
            "id": "K2_8",
            "text": "Bekerja keras untuk mencapai keberhasilan madrasah sebagai organisasi pembelajar yang efektif",
            "evidences": [
              "Dokumen kurikulum",
              "Perangkat pembelajaran",
              "data prestasi peserta didik"
            ]
          },
          {
            "no": 9,
            "id": "K2_9",
            "text": "Mengembangan kurikulum dan kegiatan pembelajaran sesuai dengan visi, misi, dan tujuan Madrasah",
            "evidences": [
              "dokumen kurikulum",
              "kalender pendidikan .",
              "peraturan akdemik.",
              "buku notulen rapat"
            ]
          },
          {
            "no": 10,
            "id": "K2_10",
            "text": "Mengelola peserta didik dalam rangka pengembangan kapasitasnya secara optimal",
            "evidences": [
              "data prestasi madrasah 1 tahun terahir",
              "program ekstrakulikuler",
              "program unggulan madrasah"
            ]
          }
        ]
      },
      {
        "number": 3,
        "code": "C",
        "domain": "TUGAS TAMBAHAN",
        "title": "Pengembangan Madrasah",
        "indicators": [
          {
            "no": 1,
            "id": "K3_1",
            "text": "Terlibat aktif dalam penyusunan rencana pengembangan madrasah jangka panjang, menengah, dan pendek dalam rangka mencapai visi, misi, dan tujuan madrasah.",
            "evidences": [
              "Dokumen Evaluasi diri madrasah",
              "Dokumen RKJM dan RKT berbasis SDM"
            ]
          },
          {
            "no": 2,
            "id": "K3_2",
            "text": "Terlibat aktif dalam pengembangan struktur organisasi madrasah yang efektif dan efisien sesuai dengan kebutuhan.",
            "evidences": [
              "bagan / struktur organisasi.",
              "notulen rapat penyusunan struktur organisasi",
              "dokumen sosialisasi.",
              "daftar hadir"
            ]
          },
          {
            "no": 3,
            "id": "K3_3",
            "text": "Terlibat aktif dalam pelaksanaan pengembangan madrasah sesuai dengan rencana jangka panjang, menengah, dan jangka pendek Madrasah menuju tercapainya visi, misi, dan tujuan Madrasah",
            "evidences": [
              "Rencana Pengembangan Madrasah (RPM)",
              "Visi, misi",
              "RKJM",
              "Dokumen hasil kegiatan pengembangan madrasah"
            ]
          },
          {
            "no": 4,
            "id": "K3_4",
            "text": "Terlibat aktif dalam pelaksanaan mewujudkan peningkatan kinerja sekolah yang signifikan sesuai dengan visi, misi, tujuan sekolah dan standard nasional pendidikan.",
            "evidences": [
              "visi madrasah.",
              "misi madrasah.",
              "tujuan.",
              "dokumen analisis 8 SNP"
            ]
          },
          {
            "no": 5,
            "id": "K3_5",
            "text": "Terlibat aktif dalam pelaksanaan monitoring, evaluasi, dan pelaporan pelaksanaan program kegiatan madrasah dengan prosedur yang tepat",
            "evidences": [
              "Dokumen pelaksanaan monitoring dan evaluasi yang sesuai"
            ]
          },
          {
            "no": 6,
            "id": "K3_6",
            "text": "Terlibat aktif dalam pelaksanaan proses perencanaan dan tindak lanjut hasil monitoring, evaluasi, dan pelaporan.",
            "evidences": [
              "Dokumen laporan pelaksanaan monitoring dan evaluasi"
            ]
          },
          {
            "no": 7,
            "id": "K3_7",
            "text": "Terlibat aktif dalam pelaksanaan penelitian tindakan Madrasah dalam rangka meningkatkan kinerja madrasah.",
            "evidences": [
              "Dokumen karya tulis ilmiah/karya inovatif"
            ]
          }
        ]
      },
      {
        "number": 4,
        "code": "D",
        "domain": "TUGAS TAMBAHAN",
        "title": "Kewirausahaan",
        "indicators": [
          {
            "no": 1,
            "id": "K4_1",
            "text": "Menciptakan inovasi yang bermanfaat bagi pengembangan madrasah",
            "evidences": [
              "Program pengembangan kewirausahaan",
              "Profil madrasah",
              "Pengembangan pembudayaan inovasi dan kreatifitas"
            ]
          },
          {
            "no": 2,
            "id": "K4_2",
            "text": "Memiliki motivasi yang kuat untuk sukses dalam melaksanakan tugas pokok dan fungsinya sebagai pemimpin pembelajaran",
            "evidences": [
              "Forum komunikasi dengan lembaga pendidikan lain dan orang tua",
              "foto-foto kegiatan",
              "Komunitas/forum kegiatan yang diikuti"
            ]
          },
          {
            "no": 3,
            "id": "K4_3",
            "text": "Memotivasi warga Madrasah untuk sukses dalam melaksanakan tugas pokok dan fungsinya masing-masing",
            "evidences": [
              "Forum komunikasi dengan lembaga pendidikan lain dan orang tua",
              "foto-foto kegiatan",
              "Komunitas/forum kegiatan yang diikuti"
            ]
          },
          {
            "no": 4,
            "id": "K4_4",
            "text": "Pantang menyerah dan selalu mencari solusi terbaik dalam menghadapi kendala yang dihadapi madrasah",
            "evidences": [
              "Rencana pengembangan kewirausahaan",
              "laporan pelaksanaan dan hasil program pengembangan unit produksi kewirausahaan"
            ]
          },
          {
            "no": 5,
            "id": "K4_5",
            "text": "Menerapkan nilai dan prinsip-prinsip kewirausahaan dalam mengembangkan madrasah",
            "evidences": [
              "Program pengembangan unit produksi kewirausahaan",
              "laporan hasil evaluasi program pengembangan kewirausahaan"
            ]
          }
        ]
      },
      {
        "number": 5,
        "code": "E",
        "domain": "TUGAS TAMBAHAN",
        "title": "Bidang Tugas Wakamad (Bidang Humas)",
        "indicators": [
          {
            "no": 1,
            "id": "K5_1",
            "text": "Membangun jejaring kerja sama dengan pihak luar",
            "evidences": [
              "Dokumen tertulis kerja sama (MUO)",
              "foto-foto kegiatan MUO",
              "sertifikat / plakat kerja sama"
            ]
          },
          {
            "no": 2,
            "id": "K5_2",
            "text": "Mengelola hubungan madrasah dengan pihak lain di luar madrasah dalam rangka mendapatkan dukungan ide, sumber belajar, dan pembiayaan madrasah.",
            "evidences": [
              "SK komite madrasah",
              "AD / ART komite madrasah",
              "program kerja komite madrasah",
              "laporan kegiatan komite madrasah",
              "dokumen tertulis kerja sama (MUO)",
              "Foto-foto kegiatan"
            ]
          },
          {
            "no": 3,
            "id": "K5_3",
            "text": "Mempublisasikan kebijakan, program Madrasah dan prestasi madrasah pada pihak diluar madrasah",
            "evidences": [
              "memiliki jaringan internet",
              "memiliki web madrasah",
              "memiliki e-mail madrasah",
              "laporan absensi elektronik",
              "dokumen lain pemanfaatan TIK"
            ]
          }
        ]
      }
    ]
  },
  "WAKA_ASRAMA": {
    "code": "WAKA_ASRAMA",
    "sheet": "WAKA ASRM",
    "label": "Wakil Kepala Madrasah Bidang Keasramaan",
    "short_label": "Waka Asrama",
    "max_score": 20,
    "competencies": [
      {
        "number": 1,
        "code": "A",
        "domain": "TUGAS TAMBAHAN",
        "title": "Kepribadian dan Sosial",
        "indicators": [
          {
            "no": 1,
            "id": "K1_1",
            "text": "Berakhlak mulia, mengembangkan budaya dan tradisi akhlak mulia, dan menjadi teladan bagi komunitas di madrasah.",
            "evidences": [
              "Daftar catatan harian guru.",
              "Hasil wawancara dengan guru dan peserta didik"
            ]
          },
          {
            "no": 2,
            "id": "K1_2",
            "text": "Melaksanakan tugas pokok dan fungsi sebagai wakil kepala madrasah dengan penuh kejujuran, ketulusan, komitmen, dan integritas.",
            "evidences": [
              "Daftar catatan harian guru.",
              "Hasil wawancara dengan guru"
            ]
          },
          {
            "no": 3,
            "id": "K1_3",
            "text": "Bersikap terbuka dalam melaksanakan tugas pokok dan fungsi sebagai wakil kepala madrasah",
            "evidences": [
              "Daftar catatan harian guru.",
              "Hasil wawancara dengan guru"
            ]
          },
          {
            "no": 4,
            "id": "K1_4",
            "text": "Mengendalikan diri dalam menghadapi masalah dan tantangan sebagai wakil kepala madrasah.",
            "evidences": [
              "Daftar catatan harian guru.",
              "Hasil wawancara dengan guru dan peserta didik"
            ]
          },
          {
            "no": 5,
            "id": "K1_5",
            "text": "Berpartisipasi dalam kegiatan sosial kemasyarakatan.",
            "evidences": [
              "Hasil wawancara dengan guru/warga sekitar",
              "Foto kegiatan"
            ]
          },
          {
            "no": 6,
            "id": "K1_6",
            "text": "Tanggap dan peduli terhadap kepentingan orang atau kelompok lain",
            "evidences": [
              "Daftar catatan harian guru.",
              "Hasil wawancara dengan guru"
            ]
          },
          {
            "no": 7,
            "id": "K1_7",
            "text": "Mengembangkan dan mengelola hubungan madrasah dengan pihak lain di luar madrasah dalam rangka mendapatkan dukungan ide, sumber belajar, dan pembiayaan madrasah.",
            "evidences": [
              "program kegiatan kerjasama",
              "foto kegiatan",
              "jadwal kegiatan",
              "laporan kegiatan"
            ]
          }
        ]
      },
      {
        "number": 2,
        "code": "B",
        "domain": "TUGAS TAMBAHAN",
        "title": "Kepemimpinan",
        "indicators": [
          {
            "no": 1,
            "id": "K2_1",
            "text": "Bertindak sesuai dengan visi dan misi madrasah",
            "evidences": [
              "Berita acara dan daftar hadir",
              "Visi misi yang telah ditetapkan oleh kamad"
            ]
          },
          {
            "no": 2,
            "id": "K2_2",
            "text": "Merumuskan tujuan yang menantang diri sendiri dan orang lain untuk mencapai standard yang tinggi",
            "evidences": [
              "Program kerja",
              "tujuan madrasah"
            ]
          },
          {
            "no": 3,
            "id": "K2_3",
            "text": "Mengembangkan madrasah menuju organisasi pembelajaran (learning organization)",
            "evidences": [
              "visi dan misi madrasah",
              "data prestasi madrasah",
              "data alumni",
              "RKJM"
            ]
          },
          {
            "no": 4,
            "id": "K2_4",
            "text": "Menciptakan budaya dan iklim madrasah yang kondusif dan inovatif bagi pembelajaran",
            "evidences": [
              "Rencana Pengembangan madrasah",
              "pengembangan budaya inovasi dan kreatifitas"
            ]
          },
          {
            "no": 5,
            "id": "K2_5",
            "text": "Memegang teguh tujuan Madrasah dengan menjadi contoh dan bertindak sebagai pemimpin pembelajaran",
            "evidences": [
              "tujuan madrasah",
              "hasil wawancara dengan guru dan peserta didik"
            ]
          },
          {
            "no": 6,
            "id": "K2_6",
            "text": "Melaksanakan kepemimpinan yang inspiratif",
            "evidences": [
              "program kegiatan",
              "hasil wawancara dengan guru dan peserta didik"
            ]
          },
          {
            "no": 7,
            "id": "K2_7",
            "text": "Membangun rasa saling percaya dan memfasilitasi kerja sama dalam rangka untuk menciptakan kolaborasi yang kuat diantara warga madrasah.",
            "evidences": [
              "SK pembagian tugas",
              "Struktur orgnisasi",
              "Uraian tugas dan fungsi"
            ]
          },
          {
            "no": 8,
            "id": "K2_8",
            "text": "Bekerja keras untuk mencapai keberhasilan madrasah sebagai organisasi pembelajar yang efektif",
            "evidences": [
              "Dokumen kurikulum",
              "Perangkat pembelajaran",
              "data prestasi peserta didik"
            ]
          },
          {
            "no": 9,
            "id": "K2_9",
            "text": "Mengembangan kurikulum dan kegiatan pembelajaran sesuai dengan visi, misi, dan tujuan Madrasah",
            "evidences": [
              "dokumen kurikulum",
              "kalender pendidikan .",
              "peraturan akdemik.",
              "buku notulen rapat"
            ]
          },
          {
            "no": 10,
            "id": "K2_10",
            "text": "Mengelola peserta didik dalam rangka pengembangan kapasitasnya secara optimal",
            "evidences": [
              "data prestasi madrasah 1 tahun terahir",
              "program ekstrakulikuler",
              "program unggulan madrasah"
            ]
          }
        ]
      },
      {
        "number": 3,
        "code": "C",
        "domain": "TUGAS TAMBAHAN",
        "title": "Pengembangan Madrasah",
        "indicators": [
          {
            "no": 1,
            "id": "K3_1",
            "text": "Terlibat aktif dalam penyusunan rencana pengembangan madrasah jangka panjang, menengah, dan pendek dalam rangka mencapai visi, misi, dan tujuan madrasah.",
            "evidences": [
              "Dokumen Evaluasi diri madrasah",
              "Dokumen RKJM dan RKT berbasis SDM"
            ]
          },
          {
            "no": 2,
            "id": "K3_2",
            "text": "Terlibat aktif dalam pengembangan struktur organisasi madrasah yang efektif dan efisien sesuai dengan kebutuhan.",
            "evidences": [
              "bagan / struktur organisasi.",
              "notulen rapat penyusunan struktur organisasi",
              "dokumen sosialisasi.",
              "daftar hadir"
            ]
          },
          {
            "no": 3,
            "id": "K3_3",
            "text": "Terlibat aktif dalam pelaksanaan pengembangan madrasah sesuai dengan rencana jangka panjang, menengah, dan jangka pendek Madrasah menuju tercapainya visi, misi, dan tujuan Madrasah",
            "evidences": [
              "Rencana Pengembangan Madrasah (RPM)",
              "Visi, misi",
              "RKJM",
              "Dokumen hasil kegiatan pengembangan madrasah"
            ]
          },
          {
            "no": 4,
            "id": "K3_4",
            "text": "Terlibat aktif dalam pelaksanaan mewujudkan peningkatan kinerja sekolah yang signifikan sesuai dengan visi, misi, tujuan sekolah dan standard nasional pendidikan.",
            "evidences": [
              "visi madrasah.",
              "misi madrasah.",
              "tujuan.",
              "dokumen analisis 8 SNP"
            ]
          },
          {
            "no": 5,
            "id": "K3_5",
            "text": "Terlibat aktif dalam pelaksanaan monitoring, evaluasi, dan pelaporan pelaksanaan program kegiatan madrasah dengan prosedur yang tepat",
            "evidences": [
              "Dokumen pelaksanaan monitoring dan evaluasi yang sesuai"
            ]
          },
          {
            "no": 6,
            "id": "K3_6",
            "text": "Terlibat aktif dalam pelaksanaan proses perencanaan dan tindak lanjut hasil monitoring, evaluasi, dan pelaporan.",
            "evidences": [
              "Dokumen laporan pelaksanaan monitoring dan evaluasi"
            ]
          },
          {
            "no": 7,
            "id": "K3_7",
            "text": "Terlibat aktif dalam pelaksanaan penelitian tindakan Madrasah dalam rangka meningkatkan kinerja madrasah.",
            "evidences": [
              "Dokumen karya tulis ilmiah/karya inovatif"
            ]
          }
        ]
      },
      {
        "number": 4,
        "code": "D",
        "domain": "TUGAS TAMBAHAN",
        "title": "Kewirausahaan",
        "indicators": [
          {
            "no": 1,
            "id": "K4_1",
            "text": "Menciptakan inovasi yang bermanfaat bagi pengembangan madrasah",
            "evidences": [
              "Program pengembangan kewirausahaan",
              "Profil madrasah",
              "Pengembangan pembudayaan inovasi dan kreatifitas"
            ]
          },
          {
            "no": 2,
            "id": "K4_2",
            "text": "Memiliki motivasi yang kuat untuk sukses dalam melaksanakan tugas pokok dan fungsinya sebagai pemimpin pembelajaran",
            "evidences": [
              "Forum komunikasi dengan lembaga pendidikan lain dan orang tua",
              "foto-foto kegiatan",
              "Komunitas/forum kegiatan yang diikuti"
            ]
          },
          {
            "no": 3,
            "id": "K4_3",
            "text": "Memotivasi warga Madrasah untuk sukses dalam melaksanakan tugas pokok dan fungsinya masing-masing",
            "evidences": [
              "Forum komunikasi dengan lembaga pendidikan lain dan orang tua",
              "foto-foto kegiatan",
              "Komunitas/forum kegiatan yang diikuti"
            ]
          },
          {
            "no": 4,
            "id": "K4_4",
            "text": "Pantang menyerah dan selalu mencari solusi terbaik dalam menghadapi kendala yang dihadapi madrasah",
            "evidences": [
              "Rencana pengembangan kewirausahaan",
              "laporan pelaksanaan dan hasil program pengembangan unit produksi kewirausahaan"
            ]
          },
          {
            "no": 5,
            "id": "K4_5",
            "text": "Menerapkan nilai dan prinsip-prinsip kewirausahaan dalam mengembangkan madrasah",
            "evidences": [
              "Program pengembangan unit produksi kewirausahaan",
              "laporan hasil evaluasi program pengembangan kewirausahaan"
            ]
          }
        ]
      },
      {
        "number": 5,
        "code": "E",
        "domain": "TUGAS TAMBAHAN",
        "title": "Bidang Tugas Wakamad (Bidang Keasramaan)",
        "indicators": [
          {
            "no": 1,
            "id": "K5_1",
            "text": "Mengelola dan mendayagunakan guru dan tenaga kependidikan asrama secara optimal.",
            "evidences": [
              "SK Pembagian tugas pendidik dan tenaga kependidikan",
              "Uraian pembagian tugas"
            ]
          },
          {
            "no": 2,
            "id": "K5_2",
            "text": "Menyusun program kegiatan pembelajaran kurikulum keasramaan dan pembinaan Imtak",
            "evidences": [
              "Memiliki program kegiatan pembelajaran keasramaan dan pembinaan imtak",
              "Memiliki program pengelolaan dan pendayagunaan sanpras"
            ]
          },
          {
            "no": 3,
            "id": "K5_3",
            "text": "Menyusun program keasramaan, melaksanakan, menilai dan menindaklanjuti kegiatan keasramaan dan pengembangan keagamaan",
            "evidences": [
              "Memiliki program kerja bidang keasramaan",
              "Memiliki laporan hasil kegiatan keasramaan",
              "Laporan hasil pembinaan",
              "Catatan rekomendasi kegiatan",
              "Rencana tindak lanjut hasil pembinaan peserta didik"
            ]
          }
        ]
      }
    ]
  },
  "KEPALA_PERPUSTAKAAN": {
    "code": "KEPALA_PERPUSTAKAAN",
    "sheet": "K PERPUS",
    "label": "Kepala Perpustakaan",
    "short_label": "Kepala Perpus",
    "max_score": 16,
    "competencies": [
      {
        "number": 1,
        "code": "A",
        "domain": "TUGAS TAMBAHAN",
        "title": "Pengelolaan Perpustakaan",
        "indicators": [
          {
            "no": 1,
            "id": "K1_1",
            "text": "Merencanakan penyelenggaraan kegiatan perpustakaan",
            "evidences": [
              "Memiliki dokumen perumusan visi-misi perpustakaan sekolah/madrasah yang ditetapkan dengan Surat Keputusan Kepala Sekolah/madrasah",
              "Memiliki naskah kebijakan pengembangan koleksi perpustakaan",
              "Memiliki dokumen renstra penyelenggaraan kegiatan perpustakaan jangka menengah dan panjang",
              "Memiliki naskah program kerja tahunan penyelenggaraan kegiatan perpustakaan",
              "Memiliki naskah program literasi sekolah"
            ]
          },
          {
            "no": 2,
            "id": "K1_2",
            "text": "Melaksanakan monitoring dan evaluasi penyelenggaraan kegiatan perpustakaan",
            "evidences": [
              "program kegiatan kerjasama",
              "foto kegiatan",
              "jadwal kegiatan",
              "laporan kegiatan"
            ]
          }
        ]
      },
      {
        "number": 2,
        "code": "B",
        "domain": "TUGAS TAMBAHAN",
        "title": "Pelayanan Perpustakaan",
        "indicators": [
          {
            "no": 1,
            "id": "K2_1",
            "text": "Melaksanakan Pelayanan teknis",
            "evidences": [
              "Memiliki laporan jumlah seleksi buku usulan pengadaan bahan perpustakaan pada tiga tahun terakhir",
              "Memiliki laporan jumlah buku yang diklasifikasi tiga tahun terakhir",
              "Memiliki laporan jumlah buku yang ditentukan tajuk subyek pada tiga tahun terakhir",
              "Memiliki laporan jumlah penyusunan alat telusur/katalog pada tiga tahun terakhir",
              "Memiliki laporan jumlah perawatan koleksi perpustakaan pada tiga tahun terakhir"
            ]
          },
          {
            "no": 2,
            "id": "K2_2",
            "text": "Melaksanakan Pelayanan pustaka",
            "evidences": [
              "Memiliki laporan jumlah pengunjung manual dan online pada tiga tahun terakhir",
              "Memiliki laporan jumlah Peminjam dan buku yang dipinjam pada tiga tahun terakhir",
              "Memiliki laporan jumlah pemustaka yang dilayani jasa rujukan manual dan online pada tiga tahun terakhir",
              "Memiliki laporan kegiatan pendidikan pemakai pada tiga tahun terakhir"
            ]
          }
        ]
      },
      {
        "number": 3,
        "code": "C",
        "domain": "TUGAS TAMBAHAN",
        "title": "Pengembangan Sistem Kepustakawanan",
        "indicators": [
          {
            "no": 1,
            "id": "K3_1",
            "text": "Melaksanakan Pengkajian Kepustakawanan",
            "evidences": [
              "Memiliki naskah kajian minat baca",
              "Memiliki naskah kajian kepuasan pemustaka",
              "Memiliki naskah kajian keterpakaian perpustakaan dalam pembelajaran",
              "Memiliki naskah kajian literasi sekolah"
            ]
          },
          {
            "no": 2,
            "id": "K3_2",
            "text": "Melaksanakan Pengembangan Kepustakawanan",
            "evidences": [
              "Memiliki dokumen promosi perpustakaan",
              "Memiliki laporan sosialisasi perpustakaan",
              "Memiliki laporan literasi perpustakaan",
              "Memiliki dokumen makalah/tulisan tentang perpustakaan"
            ]
          },
          {
            "no": 3,
            "id": "K3_3",
            "text": "Melaksanakan Pengembangan Profesi Kepustakawanan",
            "evidences": [
              "Memiliki sertifikat kegiatan pendidikan dan pelatihan dan atau bimbingan teknis di bidang Kepustakawanan",
              "Memiliki sertifikat kegiatan seminar/lokakarya/konferensi di bidang Kepustakawanan",
              "Memiliki surat tugas/sertifikat kegiatan magang/studi banding perpustakaan",
              "Memiliki dokumen kepengurusan/anggota organisasi profesi di bidang Kepustakawanan"
            ]
          }
        ]
      },
      {
        "number": 4,
        "code": "D",
        "domain": "TUGAS TAMBAHAN",
        "title": "Kewirausahaan",
        "indicators": [
          {
            "no": 1,
            "id": "K4_1",
            "text": "MelaksanakanTugas Pelayanan",
            "evidences": [
              "Berperilaku sopan",
              "Berpenampilan rapi",
              "Memberikan pelayanan sesuai kebutuhan pemustaka"
            ]
          },
          {
            "no": 2,
            "id": "K4_2",
            "text": "Memiliki Integritas",
            "evidences": [
              "Berperilaku sesuai dengan kode etik pustakawan (mematuhi norma dan etika kepustakawanan)",
              "Bertanggungjawab dalam melaksanakan tugas",
              "Melaksanakan keputusan/kesepakatan yang telah dibuat"
            ]
          },
          {
            "no": 3,
            "id": "K4_3",
            "text": "Memiliki Kedisiplinan",
            "evidences": [
              "Mematuhi aturan jam kerja pegawai",
              "Meminta ijin atasan bila meninggalkan tugas",
              "Melaksanakan tugas tepat waktu"
            ]
          },
          {
            "no": 4,
            "id": "K4_4",
            "text": "Melaksanakan Kerja sama",
            "evidences": [
              "Menghargai atasan",
              "Menghargai teman sejawat",
              "Terlibat dalam aktivitas bersama"
            ]
          }
        ]
      }
    ]
  },
  "KEPALA_LABORATORIUM": {
    "code": "KEPALA_LABORATORIUM",
    "sheet": "K LAB",
    "label": "Kepala Laboratorium",
    "short_label": "Kepala Lab",
    "max_score": 24,
    "competencies": [
      {
        "number": 1,
        "code": "A",
        "domain": "TUGAS TAMBAHAN",
        "title": "Kepribadian",
        "indicators": [
          {
            "no": 1,
            "id": "K1_1",
            "text": "Berperilaku arif dalam bertindak dan memecahkan masalah",
            "evidences": [
              "Daftar catatan harian guru",
              "Hasil wawancara dengan guru dan peserta didik"
            ]
          },
          {
            "no": 2,
            "id": "K1_2",
            "text": "Berperilaku jujur atas semua informasi kedinasan",
            "evidences": [
              "Daftar catatan harian guru",
              "Hasil wawancara dengan guru"
            ]
          },
          {
            "no": 3,
            "id": "K1_3",
            "text": "Menunjukkan kemandirian dalam bekerja di bidangnya",
            "evidences": [
              "Daftar catatan harian guru",
              "Hasil wawancara dengan guru"
            ]
          },
          {
            "no": 4,
            "id": "K1_4",
            "text": "Menunjukkan rasa percaya diri atas keputusan yang diambil",
            "evidences": [
              "Daftar catatan harian guru",
              "Hasil wawancara dengan guru dan peserta didik"
            ]
          },
          {
            "no": 5,
            "id": "K1_5",
            "text": "Berupaya meningkatkan kemampuan diri di bidangnya",
            "evidences": [
              "Daftar catatan harian guru",
              "Hasil wawancara dengan guru"
            ]
          },
          {
            "no": 6,
            "id": "K1_6",
            "text": "Bertindak secara konsisten sesuai dengan norma agama, hukum, sosial, dan budaya nasional Indonesia",
            "evidences": [
              "Surat keterangan kelakuan baik",
              "Hasil wawancara dengan guru dan peserta didik"
            ]
          },
          {
            "no": 7,
            "id": "K1_7",
            "text": "Berperilaku disiplin atas waktu dan aturan",
            "evidences": [
              "Daftar Hadir guru",
              "Hasil wawancara dengan guru dan peserta didik"
            ]
          },
          {
            "no": 8,
            "id": "K1_8",
            "text": "Bertanggung jawab terhadap tugas",
            "evidences": [
              "Daftar catatan harian guru",
              "Hasil wawancara dengan guru dan peserta didik"
            ]
          },
          {
            "no": 9,
            "id": "K1_9",
            "text": "Tekun, teliti, dan hati-hati dalam melaksanakan tugas",
            "evidences": [
              "Daftar catatan harian guru",
              "Hasil wawancara dengan guru dan peserta didik"
            ]
          },
          {
            "no": 10,
            "id": "K1_10",
            "text": "Kreatif dalam memecahkan masalah yang berkaitan dengan tugas profesinya",
            "evidences": [
              "Daftar catatan harian guru",
              "Hasil wawancara dengan guru dan peserta didik"
            ]
          },
          {
            "no": 11,
            "id": "K1_11",
            "text": "Berorientasi pada kualitas dan kepuasan layanan pemakai laboratorium",
            "evidences": [
              "Jadwal kegiatan",
              "Hasil wawancara dengan peserta didik"
            ]
          }
        ]
      },
      {
        "number": 2,
        "code": "B",
        "domain": "TUGAS TAMBAHAN",
        "title": "Sosial",
        "indicators": [
          {
            "no": 1,
            "id": "K2_1",
            "text": "Menyadari kekuatan dan kelemahan diri",
            "evidences": [
              "Dokumen evaluasi diri pendidik"
            ]
          },
          {
            "no": 2,
            "id": "K2_2",
            "text": "Bekerja sama dengan berbagai pihak secara efektif",
            "evidences": [
              "Dokumen kerjasama",
              "Hasil wawancara dengan guru dan peserta didik"
            ]
          },
          {
            "no": 3,
            "id": "K2_3",
            "text": "Berkomunikasi dengan berbagai pihak secara santun, empati, dan efektif",
            "evidences": [
              "Hasil wawancara dengan guru dan peserta didik"
            ]
          }
        ]
      },
      {
        "number": 3,
        "code": "C",
        "domain": "TUGAS TAMBAHAN",
        "title": "Pengelolaan Program dan Administrasi",
        "indicators": [
          {
            "no": 1,
            "id": "K3_1",
            "text": "Menyusun program pengelolaan laboratorium",
            "evidences": [
              "Memiliki program pengelolaan laboratorium"
            ]
          },
          {
            "no": 2,
            "id": "K3_2",
            "text": "Menyusun jadwal kegiatan laboratorium",
            "evidences": [
              "Memiliki jadwal kegiatan laboratorium"
            ]
          },
          {
            "no": 3,
            "id": "K3_3",
            "text": "Menyusun rencana pengembangan laboratorium",
            "evidences": [
              "Memiliki rencana pengembangan laboratorium"
            ]
          },
          {
            "no": 4,
            "id": "K3_4",
            "text": "Menyusun prosedur operasi standar (POS) kerja laboratorium",
            "evidences": [
              "Memiliki prosedur operasi standar (POS) kerja laboratorium"
            ]
          },
          {
            "no": 5,
            "id": "K3_5",
            "text": "Menyusun laporan kegiatan laboratorium",
            "evidences": [
              "Memiliki hasil laporan kegiatan laboratorium"
            ]
          }
        ]
      },
      {
        "number": 4,
        "code": "D",
        "domain": "TUGAS TAMBAHAN",
        "title": "Pengelolaan Pemantauan dan Evaluasi",
        "indicators": [
          {
            "no": 1,
            "id": "K4_1",
            "text": "Memantau kondisi dan keamanan bahan serta alat laboratorium",
            "evidences": [
              "Memiliki catatan kondisi dan keamanan bahan serta alat laboratorium"
            ]
          },
          {
            "no": 2,
            "id": "K4_2",
            "text": "Memantau pelaksanaan kegiatan laboratorium",
            "evidences": [
              "Memiliki data pelaksanaan kegiatan laboratorium"
            ]
          },
          {
            "no": 3,
            "id": "K4_3",
            "text": "Membuat laporan bulanan dan tahunan tentang kondisi dan pemanfaatan laboratorium",
            "evidences": [
              "Memiliki hasil laporan bulanan dan tahunan tentang kondisi dan pemanfaatan laboratorium"
            ]
          },
          {
            "no": 4,
            "id": "K4_4",
            "text": "Membuat laporan kegiatan secara periodik setiap semester",
            "evidences": [
              "Memiliki hasil laporan kegiatan secara periodik setiap semester"
            ]
          },
          {
            "no": 5,
            "id": "K4_5",
            "text": "Mengevaluasi program laboratorium untuk perbaikan selanjutnya",
            "evidences": [
              "Memiliki hasil evaluasi program laboratorium untuk perbaikan selanjutnya"
            ]
          }
        ]
      },
      {
        "number": 5,
        "code": "E",
        "domain": "TUGAS TAMBAHAN",
        "title": "Pengembangan dan Inovasi",
        "indicators": [
          {
            "no": 1,
            "id": "K5_1",
            "text": "Mengikuti perkembangan tentang pemanfaatan kegiatan laboratorium sebagai wahana pendidikan",
            "evidences": [
              "Memiliki data perkembangan tentang pemanfaatan kegiatan laboratorium sebagai wahana pendidikan"
            ]
          },
          {
            "no": 2,
            "id": "K5_2",
            "text": "Menerapkan hasil inovasi atau kajian laboratorium",
            "evidences": [
              "Memiliki data hasil inovasi atau kajian laboratorium"
            ]
          },
          {
            "no": 3,
            "id": "K5_3",
            "text": "Merancang kegiatan laboratorium untuk pendidikan dan penelitian",
            "evidences": [
              "Memiliki jadwal kegiatan laboratorium untuk pendidikan dan penelitian"
            ]
          },
          {
            "no": 4,
            "id": "K5_4",
            "text": "Melaksanakan kegiatan laboratorium untuk kepentingan pendidikan dan penelitian",
            "evidences": [
              "Memiliki laporan hasil kegiatan laboratorium untuk kepentingan pendidikan dan penelitian"
            ]
          }
        ]
      },
      {
        "number": 6,
        "code": "F",
        "domain": "TUGAS TAMBAHAN",
        "title": "Pengelolaan Lingkungan dan K3",
        "indicators": [
          {
            "no": 1,
            "id": "K6_1",
            "text": "Menyusun panduan/petunjuk praktikum",
            "evidences": [
              "Memiliki panduan/petunjuk praktikum"
            ]
          },
          {
            "no": 2,
            "id": "K6_2",
            "text": "Menetapkan ketentuan mengenai kesehatan dan keselamatan kerja (K3)",
            "evidences": [
              "Memiliki tata cara/ketentuan mengenai kesehatan dan keselamatan kerja (K3)"
            ]
          },
          {
            "no": 3,
            "id": "K6_3",
            "text": "Menerapkan ketentuan mengenai kesehatan dan keselamatan kerja (K3).",
            "evidences": [
              "Memiliki data pelaksanaan ketentuan mengenai kesehatan dan keselamatan kerja (K3)."
            ]
          },
          {
            "no": 4,
            "id": "K6_4",
            "text": "Menerapkan prosedur penanganan bahan berbahaya dan beracun",
            "evidences": [
              "Memiliki prosedur penanganan bahan berbahaya dan beracun"
            ]
          },
          {
            "no": 5,
            "id": "K6_5",
            "text": "Memantau bahan berbahaya dan beracun, serta peralatan keselamatan kerja",
            "evidences": [
              "Memiliki data hasil pemantauan bahan berbahaya dan beracun, serta peralatan keselamatan kerja."
            ]
          }
        ]
      }
    ]
  }
};

const GOLONGAN_TABLE = [
  {
    "code": "NON_ASN",
    "label": "Non-ASN / GTY",
    "pangkat": "Guru Tetap Yayasan / Non-ASN",
    "next_golongan": null,
    "akk": null,
    "akpkb": null,
    "akp": null
  },
  {
    "code": "III.a",
    "label": "III.a — Penata Muda",
    "pangkat": "Guru Pertama/Penata Muda",
    "next_golongan": "III.b",
    "akk": 50,
    "akpkb": 3,
    "akp": 5
  },
  {
    "code": "III.b",
    "label": "III.b — Penata Muda Tk. I",
    "pangkat": "Guru Pertama/Penata Muda Tingkat I",
    "next_golongan": "III.c",
    "akk": 50,
    "akpkb": 7,
    "akp": 5
  },
  {
    "code": "III.c",
    "label": "III.c — Penata",
    "pangkat": "Guru Muda/Penata",
    "next_golongan": "III.d",
    "akk": 100,
    "akpkb": 9,
    "akp": 10
  },
  {
    "code": "III.d",
    "label": "III.d — Penata Tk. I",
    "pangkat": "Guru Muda/Penata Tingkat I",
    "next_golongan": "IV.a",
    "akk": 100,
    "akpkb": 12,
    "akp": 10
  },
  {
    "code": "IV.a",
    "label": "IV.a — Pembina",
    "pangkat": "Guru Madya/Pembina",
    "next_golongan": "IV.b",
    "akk": 150,
    "akpkb": 16,
    "akp": 15
  },
  {
    "code": "IV.b",
    "label": "IV.b — Pembina Tk. I",
    "pangkat": "Guru Madya/Pembina Tingkat I",
    "next_golongan": "IV.c",
    "akk": 150,
    "akpkb": 16,
    "akp": 15
  },
  {
    "code": "IV.c",
    "label": "IV.c — Pembina Utama Muda",
    "pangkat": "Guru Madya/Pembina Utama Muda",
    "next_golongan": "IV.d",
    "akk": 150,
    "akpkb": 19,
    "akp": 15
  },
  {
    "code": "IV.d",
    "label": "IV.d — Pembina Utama Madya",
    "pangkat": "Guru Utama/Pembina Utama Madya",
    "next_golongan": "IV.e",
    "akk": 200,
    "akpkb": 25,
    "akp": 20
  },
  {
    "code": "IV.e",
    "label": "IV.e — Pembina Utama",
    "pangkat": "Guru Utama/Pembina Utama",
    "next_golongan": null,
    "akk": null,
    "akpkb": null,
    "akp": null
  }
];

const PREDICATE_BANDS = [
  {
    "max": 50,
    "predicate": "Kurang",
    "npk": 25
  },
  {
    "max": 60,
    "predicate": "Sedang",
    "npk": 50
  },
  {
    "max": 75,
    "predicate": "Cukup",
    "npk": 75
  },
  {
    "max": 90,
    "predicate": "Baik",
    "npk": 100
  },
  {
    "max": 100,
    "predicate": "Amat Baik",
    "npk": 125
  }
];

const ASSESSMENT_KINDS = [
  {
    "code": "FORMATIF",
    "label": "Formatif (Awal Tahun)"
  },
  {
    "code": "SUMATIF",
    "label": "Sumatif (Akhir Tahun)"
  },
  {
    "code": "KEMAJUAN",
    "label": "Kemajuan / Pemantauan"
  }
];

module.exports = {
  PRIMARY_INSTRUMENTS,
  ADDITIONAL_INSTRUMENTS,
  GOLONGAN_TABLE,
  PREDICATE_BANDS,
  ASSESSMENT_KINDS
};
