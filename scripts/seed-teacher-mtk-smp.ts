/**
 * Seed script: Guru Matematika SMP Kelas 7
 * SMP Negeri 1 Nusantara - TA 2026/2027 Semester Ganjil
 * Guru: Ibu Sri Wahyuni, S.Pd. (guru.mtk@klassa.id / GuruMtk2026!)
 * Rombel: 7-A (28 siswa) & 7-B (28 siswa)
 *
 * Data relasional lengkap:
 * - School + AcademicPeriod aktif
 * - User + Account (Better Auth credential) + TeacherProfile + TeacherSchoolMembership
 * - Subject (Matematika) + Class (7-A, 7-B) + ClassStudent (NIS, PIN, data diri)
 * - TeachingContext + TeachingSchedule + AcademicContextProfile (Fase D Kurikulum Merdeka)
 * - LearningObjective (TP Bilangan Bulat, Pecahan, Aljabar, PLSV, Aritmetika Sosial) + AcademicPlanItem (PROTA)
 * - AssessmentType + GradePolicy + GradePolicyItem (Tugas 30%, UH 25%, STS 25%, Kuis CBT 20%)
 * - TeachingSession (12 pekan pertemuan terstruktur: rencana topik, aktivitas, refleksi)
 * - AttendanceRecord (kehadiran realistis: mayoritas hadir, sakit izin tercatat logis)
 * - Assessment (Tugas 1, UH 1, Tugas 2, STS, Kuis CBT) + AssessmentResult (nilai koheren)
 * - Assignment + AssignmentSubmission (dengan lampiran teks jawaban & feedback guru)
 * - Quiz + QuizQuestion (10 soal PG MTK SMP Kelas 7) + QuizStudentAccess + QuizAttempt + QuizAnswer
 * - StudentMonitoringNote (catatan remedial dan siswa berbakat olimpiade)
 * - TeacherAgentMemory (konteks asisten AI guru)
 */

import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, AttendanceStatus } from "@prisma/client";
import { hashPassword } from "better-auth/crypto";
import dotenv from "dotenv";

dotenv.config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
  idleTimeoutMillis: 120_000,
  connectionTimeoutMillis: 30_000,
});
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

(process.env as Record<string, string | undefined>).NODE_ENV = process.env.NODE_ENV || "development";

// ─────────────────────────────────────────────────────────────
// KONSTANTA IDENTITAS
// ─────────────────────────────────────────────────────────────
const SCHOOL_ID = "school_smpn1_nusantara";
const SCHOOL_NPSN = "20107788";
const PERIOD_ID = "period_2026_ganjil_smpn1";
const SUBJECT_ID = "sub_mtk_smp_k7";

const TEACHER = {
  userId: "user_guru_sri_wahyuni",
  accountId: "acc_guru_sri_wahyuni",
  profileId: "tp_guru_sri_wahyuni",
  name: "Sri Wahyuni, S.Pd.",
  email: "guru.mtk@klassa.id",
  password: "GuruMtk2026!",
  preferredName: "Bu Sri",
};

const STUDENT_PIN = "1234";
const SEMESTER_START_MONDAY = new Date("2026-07-13T00:00:00Z");
const WEEKS = 12;
const TZ = "+07:00";

function mondayOfWeek(w: number): Date {
  const d = new Date(SEMESTER_START_MONDAY);
  d.setUTCDate(d.getUTCDate() + (w - 1) * 7);
  return d;
}

function sessionDate(week: number, dayOfWeek: number): Date {
  const d = mondayOfWeek(week);
  d.setUTCDate(d.getUTCDate() + (dayOfWeek - 1));
  return d;
}

function atTime(date: Date, hhmm: string): Date {
  return new Date(`${date.toISOString().slice(0, 10)}T${hhmm}:00${TZ}`);
}

const pad = (n: number) => String(n).padStart(2, "0");
const clamp = (v: number, lo = 45, hi = 100) => Math.max(lo, Math.min(hi, Math.round(v)));

function scoreFor(ability: number, studentIdx: number, key: number, kind: "tugas" | "uh" | "sts" | "kuis", absences: number): number {
  const kindOffset = kind === "tugas" ? 3 : kind === "uh" ? 0 : kind === "sts" ? -2 : 1;
  const jitter = ((studentIdx * 11 + key * 7) % 9) - 4; // -4..+4
  const penalty = absences >= 2 ? -4 : 0;
  return clamp(ability + kindOffset + jitter + penalty);
}

// ─────────────────────────────────────────────────────────────
// DATA SISWA SMP KELAS 7
// ─────────────────────────────────────────────────────────────
interface RosterStudent {
  name: string;
  nis: string;
  ability: number;
  birthDate: string;
}

interface Roster {
  key: string;
  className: string;
  normalizedName: string;
  gradeLevel: string;
  joinCode: string;
  dayOfWeek: number; // 1=Senin, 2=Selasa, dst
  startTime: string;
  endTime: string;
  students: RosterStudent[];
  incidents: { idx: number; week: number; status: AttendanceStatus }[];
}

const NAMES_7A: [string, number][] = [
  ["Ahmad Fauzi Rahman", 88],
  ["Aisyah Putri Azzahra", 94],
  ["Anisa Rahmadani", 82],
  ["Bagas Pratama Putra", 74],
  ["Bunga Citra Lestari", 86],
  ["Danendra Arya Wijaya", 80],
  ["Desta Ramadhan", 68],
  ["Dina Safitri", 91],
  ["Fahri Hamzah Alfarizi", 76],
  ["Farhan Maulana", 85],
  ["Ghaida Nur Syahidah", 89],
  ["Gilang Bintang Pamungkas", 72],
  ["Hafizhan Zikri", 64],
  ["Ibrahim Qaisar", 79],
  ["Khadijah Naura", 93],
  ["Luthfi Hakim", 77],
  ["Maulana Malik Ibrahim", 83],
  ["Nabila Khoirunnisa", 87],
  ["Naufal Daniswara", 70],
  ["Nurul Azizah", 84],
  ["Rafi Ahmad Siddiq", 75],
  ["Raisa Amanda Putri", 90],
  ["Rayhan Dwi Saputra", 81],
  ["Rizky Febrian", 66],
  ["Salsabila Khumaira", 92],
  ["Tegar Pradipta", 78],
  ["Wahyu Setiawan", 69],
  ["Zahra Kirana Maharani", 85],
];

const NAMES_7B: [string, number][] = [
  ["Aditya Nur Hidayat", 84],
  ["Alifa Syakira", 90],
  ["Andika Tri Wicaksono", 77],
  ["Aqila Zahra Ramadhani", 92],
  ["Bayu Aji Pamungkas", 73],
  ["Cantika Dewi Prameswari", 88],
  ["Darel Putra Pratama", 71],
  ["Dea Ananda", 82],
  ["Dzaky Fathurrahman", 79],
  ["Elina Permata", 86],
  ["Farrel Ivander", 65],
  ["Febriana Rahmawati", 85],
  ["Galang Dwi Anggara", 74],
  ["Hanif Rabbani", 95],
  ["Intan Nuraini", 81],
  ["Kayla Shafira", 89],
  ["Kevin Julian", 68],
  ["Luthfiana Rahma", 83],
  ["Muhammad Ridho", 76],
  ["Nada Syifa Kamila", 91],
  ["Panji Kusuma", 70],
  ["Putra Wijaya", 78],
  ["Rania Aurelia", 87],
  ["Reza Pratama", 67],
  ["Salma Nadia", 84],
  ["Syahrul Munir", 75],
  ["Tiara Andini Putri", 89],
  ["Zaki Ardiansyah", 80],
];

function buildStudents(list: [string, number][], classPrefix: string, birthYear: number): RosterStudent[] {
  return list.map(([name, ability], i) => {
    const no = i + 1;
    const m = (no % 12) + 1;
    const d = (no % 27) + 1;
    return {
      name,
      nis: `20267${classPrefix}${pad(no)}`,
      ability,
      birthDate: `${birthYear}-${pad(m)}-${pad(d)}`,
    };
  });
}

const ROSTERS: Roster[] = [
  {
    key: "7a",
    className: "7-A",
    normalizedName: "7-a",
    gradeLevel: "7",
    joinCode: "MTK7A26",
    dayOfWeek: 2, // Selasa
    startTime: "07:30",
    endTime: "09:30",
    students: buildStudents(NAMES_7A, "1", 2013),
    incidents: [
      { idx: 6, week: 3, status: "SICK" },
      { idx: 6, week: 7, status: "SICK" },
      { idx: 12, week: 5, status: "PERMISSION" },
      { idx: 23, week: 4, status: "ABSENT" },
      { idx: 8, week: 8, status: "SICK" },
      { idx: 18, week: 10, status: "ABSENT" },
    ],
  },
  {
    key: "7b",
    className: "7-B",
    normalizedName: "7-b",
    gradeLevel: "7",
    joinCode: "MTK7B26",
    dayOfWeek: 4, // Kamis
    startTime: "09:45",
    endTime: "11:45",
    students: buildStudents(NAMES_7B, "2", 2013),
    incidents: [
      { idx: 10, week: 2, status: "SICK" },
      { idx: 10, week: 6, status: "SICK" },
      { idx: 16, week: 4, status: "ABSENT" },
      { idx: 20, week: 8, status: "PERMISSION" },
      { idx: 4, week: 9, status: "SICK" },
      { idx: 23, week: 10, status: "ABSENT" },
    ],
  },
];

// ─────────────────────────────────────────────────────────────
// CAPAIAN & TUJUAN PEMBELAJARAN (Kurikulum Merdeka - Fase D MTK Kelas 7)
// ─────────────────────────────────────────────────────────────
const TP_LIST: { code: string; desc: string; hours: number }[] = [
  {
    code: "TP-7.1",
    desc: "Membaca, menuliskan, membandingkan, serta melakukan operasi aritmetika pada bilangan bulat dan pecahan dalam masalah kontekstual.",
    hours: 12,
  },
  {
    code: "TP-7.2",
    desc: "Menyatakan suatu situasi ke dalam bentuk aljabar dan menggunakan sifat-sifat operasi aljabar untuk menyederhanakan ekspresi aljabar.",
    hours: 10,
  },
  {
    code: "TP-7.3",
    desc: "Menjelaskan konsep persamaan dan pertidaksamaan linear satu variabel serta menyelesaikan masalah nyata yang memuatnya.",
    hours: 10,
  },
  {
    code: "TP-7.4",
    desc: "Memahami konsep rasio (perbandingan senilai dan berbalik nilai) serta menerapkannya dalam skala peta dan kehidupan sehari-hari.",
    hours: 8,
  },
  {
    code: "TP-7.5",
    desc: "Menganalisis konsep aritmetika sosial (harga beli, harga jual, untung, rugi, diskon, persentase untung/rugi, dan pajak) dalam transaksi ekonomi harian.",
    hours: 8,
  },
];

// 12 Pekan Pertemuan (1 pertemuan = 5 JP / blok mingguan)
// Format: [tpIndex (1..5), topik, ringkasan aktivitas, refleksi guru]
const SESSIONS_PLAN: [number, string, string, string][] = [
  [
    1,
    "Konsep Bilangan Bulat Positif, Negatif & Garis Bilangan",
    "Apersepsi menggunakan contoh suhu udara di Dieng dan kedalaman penyelam. Siswa menggambar garis bilangan dan membandingkan bilangan bulat.",
    "Siswa antusias dengan analogi suhu; sebagian kecil masih bingung membandingkan dua bilangan negatif (misal -7 vs -3). Dikuatkan kembali lewat garis bilangan.",
  ],
  [
    1,
    "Operasi Hitung Penjumlahan & Pengurangan Bilangan Bulat",
    "Praktik operasi hitung menggunakan kancing warna (positif dan negatif) serta aturan pergeseran garis bilangan. Pemberian latihan berpasangan.",
    "Metode kancing warna sangat membantu siswa visual dalam memahami konsep 'mengurangi bilangan negatif sama dengan menambah'. Laju kelas kondusif.",
  ],
  [
    1,
    "Operasi Perkalian & Pembagian Bilangan Bulat + Masalah Kontekstual",
    "Diskusi sifat operasi hitung, urutan operasi hitung campuran (KABATAKU), pembagian Lembar Tugas 1: Tantangan Operasi Bilangan Bulat.",
    "Tugas 1 dibagikan; siswa perlu diingatkan teliti mendahulukan perkalian sebelum penjumlahan pada operasi campuran.",
  ],
  [
    1,
    "Pecahan & Desimal: Operasi dan Penerapannya + Ulangan Harian 1",
    "Review cepat operasi pecahan campuran, dilanjutkan pelaksanaan Ulangan Harian 1 (UH 1: Bilangan Bulat & Pecahan) selama 45 menit.",
    "UH 1 berjalan tertib; 80% siswa mencapai KKTP 75. Tiga siswa yang masih kesulitan operasi pecahan dijadwalkan pendampingan remedial.",
  ],
  [
    2,
    "Mengenal Bentuk Aljabar: Variabel, Koefisien, Konstanta, dan Suku",
    "Analisis pola permen dalam toples untuk mengenalkan konsep variabel x. Siswa mengelompokkan suku sejenis dan tidak sejenis.",
    "Transisi dari angka murni ke simbol huruf awalnya memicu pertanyaan; begitu dikaitkan dengan kotak misteri belanjaan, siswa langsung paham.",
  ],
  [
    2,
    "Operasi Penjumlahan, Pengurangan & Perkalian Bentuk Aljabar",
    "Eksplorasi ubin aljabar (algebra tiles) untuk penjumlahan dan sifat distributif perkalian suku aljabar. Pembagian Tugas 2: Pemodelan Aljabar.",
    "Penggunaan ubin aljabar memperjelas bahwa x^2 berbeda dengan 2x. Tugas 2 dikerjakan mandiri dan dikumpulkan pekan depan.",
  ],
  [
    3,
    "Persamaan Linear Satu Variabel (PLSV): Konsep Ekuivalensi",
    "Simulasi timbangan neraca dua lengan untuk mencari nilai variabel x yang seimbang. Diskusi langkah penyelesaian kedua ruas.",
    "Analogi timbangan sangat efektif menanamkan prinsip perlakuan adil pada kedua ruas persamaan.",
  ],
  [
    1,
    "Sumatif Tengah Semester (STS) Ganjil — Bilangan Bulat & Aljabar",
    "Pelaksanaan asesmen Sumatif Tengah Semester (STS) tertulis 90 menit mencakup TP-7.1 s.d. TP-7.3.",
    "STS berjalan tertib. Hasil menunjukkan penguasaan aljabar dasar baik, namun soal cerita pemodelan masih memerlukan latihan lanjutan.",
  ],
  [
    3,
    "Pertidaksamaan Linear Satu Variabel (PtLSV) & Garis Bilangan Penyelesaian",
    "Membahas syarat batas usia SIM dan kapasitas lift. Menentukan himpunan penyelesaian PtLSV dan menggambarkan interval pada garis bilangan.",
    "Aturan membalik tanda pertidaksamaan saat dikali/dibagi bilangan negatif ditekankan berulang kali agar tidak salah fatal.",
  ],
  [
    4,
    "Perbandingan Senilai, Berbalik Nilai & Skala Peta + Kuis CBT",
    "Eksplorasi resep kue dan kecepatan vs waktu tempuh. Dilanjutkan pelaksanaan Kuis CBT Matematika di lab komputer (10 soal PG).",
    "Kuis CBT di lab berjalan lancar; siswa antusias melihat skor instan. Analisis butir soal langsung terlihat pada dashboard guru.",
  ],
  [
    5,
    "Aritmetika Sosial: Harga Jual, Beli, Untung, Rugi, dan Persentase",
    "Simulasi pasar kelas (market day mini) untuk menghitung laba kotor, laba bersih, dan persentase keuntungan pedagang UMKM.",
    "Pembelajaran berbasis simulasi pasar membuat konsep untung/rugi sangat riil dan bermakna bagi peserta didik.",
  ],
  [
    5,
    "Aritmetika Sosial: Diskon, Pajak (PPN/PPh), Bruto, Netto, dan Tara",
    "Analisis struk belanja minimarket dan kemasan makanan ringan untuk menemukan nilai bruto, netto, dan tara. Refleksi tengah semester.",
    "Siswa kaget mengetahui kemasan snack memiliki tara 5-10%. Seluruh materi 12 pekan selesai dengan tuntas dan portofolio nilai lengkap.",
  ],
];

// ─────────────────────────────────────────────────────────────
// BANK SOAL KUIS CBT (10 Soal PG MTK SMP Kelas 7 - 100 Poin)
// ─────────────────────────────────────────────────────────────
interface QuizQ {
  text: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

const QUIZ_QUESTIONS: QuizQ[] = [
  {
    text: "Suhu di dalam ruang pendingin mula-mula -4°C. Jika suhu dinaikkan sebesar 9°C, maka suhu sekarang adalah ...",
    options: ["-13°C", "-5°C", "5°C", "13°C"],
    correctIndex: 2,
    explanation: "-4 + 9 = 5°C.",
  },
  {
    text: "Hasil dari (-12) + 20 × (-3) - (-15) adalah ...",
    options: ["-57", "-87", "33", "-63"],
    correctIndex: 0,
    explanation: "Dahulukan perkalian: 20 × (-3) = -60. Maka (-12) + (-60) - (-15) = -72 + 15 = -57.",
  },
  {
    text: "Bentuk sederhana dari 5x - 3y + 7 - 2x + 8y - 12 adalah ...",
    options: ["3x + 5y - 5", "3x - 5y + 5", "7x + 5y - 5", "3x + 11y - 19"],
    correctIndex: 0,
    explanation: "(5x - 2x) + (-3y + 8y) + (7 - 12) = 3x + 5y - 5.",
  },
  {
    text: "Jika x = -3 dan y = 4, nilai dari 2x² - 3y adalah ...",
    options: ["6", "-24", "30", "-6"],
    correctIndex: 0,
    explanation: "2(-3)² - 3(4) = 2(9) - 12 = 18 - 12 = 6.",
  },
  {
    text: "Penyelesaian dari persamaan linear 3(2x - 1) = 4x + 9 adalah ...",
    options: ["x = 3", "x = 4", "x = 6", "x = 8"],
    correctIndex: 2,
    explanation: "6x - 3 = 4x + 9 => 6x - 4x = 9 + 3 => 2x = 12 => x = 6.",
  },
  {
    text: "Sebuah peta dibuat dengan skala 1 : 250.000. Jika jarak dua kota pada peta 6 cm, jarak sebenarnya kedua kota tersebut adalah ...",
    options: ["1,5 km", "15 km", "150 km", "25 km"],
    correctIndex: 1,
    explanation: "Jarak sebenarnya = 6 cm × 250.000 = 1.500.000 cm = 15 km.",
  },
  {
    text: "Suatu pekerjaan dapat diselesaikan oleh 12 orang pekerja dalam waktu 20 hari. Jika pekerjaan tersebut ingin diselesaikan dalam 15 hari, banyak pekerja yang diperlukan adalah ...",
    options: ["14 orang", "16 orang", "18 orang", "20 orang"],
    correctIndex: 1,
    explanation: "Perbandingan berbalik nilai: (12 × 20) / 15 = 240 / 15 = 16 orang.",
  },
  {
    text: "Pak Joko membeli sebuah sepeda seharga Rp800.000,00 lalu menjualnya kembali dengan harga Rp920.000,00. Persentase keuntungan Pak Joko adalah ...",
    options: ["12%", "15%", "17,5%", "20%"],
    correctIndex: 1,
    explanation: "Untung = 920.000 - 800.000 = 120.000. Persentase = (120.000 / 800.000) × 100% = 15%.",
  },
  {
    text: "Sebuah toko pakaian memberikan diskon 25% untuk sehelai kemeja berlabel harga Rp160.000,00. Uang yang harus dibayar pembeli adalah ...",
    options: ["Rp110.000,00", "Rp120.000,00", "Rp130.000,00", "Rp140.000,00"],
    correctIndex: 1,
    explanation: "Diskon = 25% × 160.000 = 40.000. Bayar = 160.000 - 40.000 = Rp120.000,00.",
  },
  {
    text: "Satu karung beras tertulis Bruto = 50 kg dan Tara = 2%. Berat bersih (Netto) beras tersebut adalah ...",
    options: ["48 kg", "48,5 kg", "49 kg", "49,5 kg"],
    correctIndex: 2,
    explanation: "Tara = 2% × 50 kg = 1 kg. Netto = 50 kg - 1 kg = 49 kg.",
  },
];

async function main() {
  console.log("🚀 Menyiapkan Seeder Guru MTK SMP Kelas 7...");

  const { hashPin } = await import("../src/lib/student-pin");
  const pinHash = await hashPin(STUDENT_PIN);
  const passwordHash = await hashPassword(TEACHER.password);

  const tcIds = ROSTERS.map((r) => `tc_sri_${r.key}`);
  const classIds = ROSTERS.map((r) => `cls_smp_${r.key}`);

  console.log("🧹 Membersihkan data seeder MTK SMP lama (jika ada)...");
  await prisma.quizAnswer.deleteMany({ where: { attempt: { quiz: { teachingContextId: { in: tcIds } } } } });
  await prisma.quizAttempt.deleteMany({ where: { quiz: { teachingContextId: { in: tcIds } } } });
  await prisma.quizStudentAccess.deleteMany({ where: { quiz: { teachingContextId: { in: tcIds } } } });
  await prisma.quizQuestion.deleteMany({ where: { quiz: { teachingContextId: { in: tcIds } } } });
  await prisma.quiz.deleteMany({ where: { teachingContextId: { in: tcIds } } });
  await prisma.assignmentSubmission.deleteMany({ where: { assignment: { teachingContextId: { in: tcIds } } } });
  await prisma.assignment.deleteMany({ where: { teachingContextId: { in: tcIds } } });
  await prisma.assessmentResult.deleteMany({ where: { assessment: { teachingContextId: { in: tcIds } } } });
  await prisma.assessmentLearningObjective.deleteMany({ where: { assessment: { teachingContextId: { in: tcIds } } } });
  await prisma.assessment.deleteMany({ where: { teachingContextId: { in: tcIds } } });
  await prisma.attendanceRecord.deleteMany({ where: { teachingSession: { teachingContextId: { in: tcIds } } } });
  await prisma.teachingSessionLearningObjective.deleteMany({ where: { teachingSession: { teachingContextId: { in: tcIds } } } });
  await prisma.teachingSession.deleteMany({ where: { teachingContextId: { in: tcIds } } });
  await prisma.studentMonitoringNote.deleteMany({ where: { teachingContextId: { in: tcIds } } });
  await prisma.academicPlanItem.deleteMany({ where: { teachingContextId: { in: tcIds } } });
  await prisma.learningObjective.deleteMany({ where: { teachingContextId: { in: tcIds } } });
  await prisma.gradePolicyItem.deleteMany({ where: { gradePolicy: { teachingContextId: { in: tcIds } } } });
  await prisma.gradePolicy.deleteMany({ where: { teachingContextId: { in: tcIds } } });
  await prisma.assessmentType.deleteMany({ where: { teachingContextId: { in: tcIds } } });
  await prisma.teachingSchedule.deleteMany({ where: { teachingContextId: { in: tcIds } } });
  await prisma.academicContextProfile.deleteMany({ where: { teachingContextId: { in: tcIds } } });
  await prisma.teachingContext.deleteMany({ where: { id: { in: tcIds } } });
  await prisma.classStudent.deleteMany({ where: { classId: { in: classIds } } });
  await prisma.student.deleteMany({
    where: { schoolId: SCHOOL_ID, nis: { in: ROSTERS.flatMap((r) => r.students.map((s) => s.nis)) } },
  });
  await prisma.class.deleteMany({ where: { id: { in: classIds } } });
  await prisma.subject.deleteMany({ where: { id: SUBJECT_ID } });
  await prisma.teacherAgentMemory.deleteMany({ where: { teacherProfileId: TEACHER.profileId } });
  await prisma.teacherSchoolMembership.deleteMany({ where: { teacherProfileId: TEACHER.profileId } });
  await prisma.teacherProfile.deleteMany({ where: { id: TEACHER.profileId } });
  await prisma.account.deleteMany({ where: { id: TEACHER.accountId } });
  await prisma.user.deleteMany({ where: { id: TEACHER.userId } });

  // 1. Sekolah & Periode Akademik
  console.log("🏫 Memastikan Sekolah & Periode SMP...");
  const school = await prisma.school.upsert({
    where: { npsn: SCHOOL_NPSN },
    update: {
      name: "SMP Negeri 1 Nusantara",
      normalizedName: "smp negeri 1 nusantara",
      city: "Jakarta Pusat",
      province: "DKI Jakarta",
      deactivatedAt: null,
    },
    create: {
      id: SCHOOL_ID,
      name: "SMP Negeri 1 Nusantara",
      normalizedName: "smp negeri 1 nusantara",
      npsn: SCHOOL_NPSN,
      city: "Jakarta Pusat",
      province: "DKI Jakarta",
    },
  });

  const period = await prisma.academicPeriod.upsert({
    where: {
      schoolId_year_semester: {
        schoolId: school.id,
        year: "2026/2027",
        semester: "Ganjil",
      },
    },
    update: { status: "ACTIVE", entityStatus: "ACTIVE" },
    create: {
      id: PERIOD_ID,
      schoolId: school.id,
      year: "2026/2027",
      semester: "Ganjil",
      status: "ACTIVE",
      entityStatus: "ACTIVE",
    },
  });

  // 2. Akun Guru Sri Wahyuni
  console.log("👩‍🏫 Membuat akun guru:", TEACHER.name);
  await prisma.user.create({
    data: {
      id: TEACHER.userId,
      name: TEACHER.name,
      email: TEACHER.email,
      emailVerified: true,
      platformRole: "USER",
      role: "user",
      registrationOrigin: "PUBLIC_REGISTER",
      createdAt: new Date("2026-07-01T02:00:00Z"),
      updatedAt: new Date(),
    },
  });
  await prisma.account.create({
    data: {
      id: TEACHER.accountId,
      accountId: TEACHER.userId,
      providerId: "credential",
      userId: TEACHER.userId,
      password: passwordHash,
      createdAt: new Date("2026-07-01T02:00:00Z"),
      updatedAt: new Date(),
    },
  });
  await prisma.teacherProfile.create({
    data: {
      id: TEACHER.profileId,
      userId: TEACHER.userId,
      activeSchoolId: school.id,
      preferredName: TEACHER.preferredName,
      onboardingCompleted: true,
    },
  });
  await prisma.teacherSchoolMembership.create({
    data: {
      teacherProfileId: TEACHER.profileId,
      schoolId: school.id,
      status: "ACTIVE",
      workspaceRole: "OWNER",
      createdAt: new Date("2026-07-06T02:00:00Z"),
      updatedAt: new Date("2026-07-06T02:00:00Z"),
    },
  });

  // Memori Asisten AI Guru
  await prisma.teacherAgentMemory.create({
    data: {
      teacherProfileId: TEACHER.profileId,
      communicationTone: "RAMAH_SOPAN",
      preferredModel: "gemini-1.5-flash",
      pedagogyDefaults: {
        pedagogyFocus: "Concrete-Pictorial-Abstract (CPA) matematika realistik",
        passingScore: 75,
        targetGrade: "7",
      },
      customContext:
        "Bu Sri Wahyuni adalah guru Matematika SMP berpengalaman yang mengampu kelas 7-A dan 7-B. Pendekatan mengajarnya berbasis Kurikulum Merdeka (Fase D) dengan analogi konkret harian, alat peraga visual (ubin aljabar, neraca), dan asesmen berkesinambungan. Siswa berbakat matematika dipersiapkan untuk OSN Matematika SMP (Hanif Rabbani & Aisyah Putri Azzahra).",
    },
  });

  // 3. Mapel Matematika
  const subject = await prisma.subject.create({
    data: {
      id: SUBJECT_ID,
      schoolId: school.id,
      name: "Matematika",
      normalizedName: "matematika-smp-7",
      shortName: "MTK",
      status: "ACTIVE",
    },
  });

  // 4. Proses Tiap Rombel (7-A dan 7-B)
  for (const roster of ROSTERS) {
    console.log(`\n📚 Membangun Rombel ${roster.className} (${roster.students.length} siswa)...`);

    const cls = await prisma.class.create({
      data: {
        id: `cls_smp_${roster.key}`,
        schoolId: school.id,
        name: roster.className,
        normalizedName: roster.normalizedName,
        gradeLevel: roster.gradeLevel,
        status: "ACTIVE",
        joinCode: roster.joinCode,
      },
    });

    // Siswa & ClassStudent
    await prisma.student.createMany({
      data: roster.students.map((st) => ({
        schoolId: school.id,
        nis: st.nis,
        fullName: st.name,
        birthDate: st.birthDate,
        accessPinHash: pinHash,
        pinUpdatedAt: new Date("2026-07-10T02:00:00Z"),
        accountStatus: "ACTIVE",
        status: "ACTIVE",
      })),
    });

    const studentRecords = await prisma.student.findMany({
      where: { schoolId: school.id, nis: { in: roster.students.map((s) => s.nis) } },
      select: { id: true, nis: true },
    });
    const nisToId = new Map(studentRecords.map((s) => [s.nis, s.id]));

    await prisma.classStudent.createMany({
      data: roster.students.map((st) => ({
        classId: cls.id,
        studentId: nisToId.get(st.nis)!,
        academicPeriodId: period.id,
      })),
    });

    const students = roster.students.map((st) => ({
      ...st,
      id: nisToId.get(st.nis)!,
      absences: roster.incidents.filter((inc) => inc.idx === roster.students.indexOf(st)).length,
    }));

    // TeachingContext
    const tcId = `tc_sri_${roster.key}`;
    await prisma.teachingContext.create({
      data: {
        id: tcId,
        teacherProfileId: TEACHER.profileId,
        schoolId: school.id,
        academicPeriodId: period.id,
        subjectId: subject.id,
        classId: cls.id,
      },
    });

    await prisma.teachingSchedule.create({
      data: {
        id: `sched_sri_${roster.key}`,
        teachingContextId: tcId,
        dayOfWeek: roster.dayOfWeek,
        startTime: roster.startTime,
        endTime: roster.endTime,
      },
    });

    await prisma.academicContextProfile.create({
      data: {
        teachingContextId: tcId,
        curriculumName: "Kurikulum Merdeka",
        phase: "D",
        hoursPerWeek: 5,
        effectiveWeeksSem1: 18,
        effectiveWeeksSem2: 16,
        cpText:
          "Peserta didik mampu memahami dan menyelesaikan masalah operasional aritmetika bilangan bulat, pecahan, aljabar linear, perbandingan rasio, serta aplikasi aritmetika sosial secara logis dan kritis.",
        academicNote: `Kelas ${roster.className} Matematika Fase D Semester Ganjil. Pembelajaran memadukan eksplorasi kontekstual, pemodelan rumus, dan tes digital CBT di lab.`,
      },
    });

    // TP & PROTA
    const loIds = TP_LIST.map((_, i) => `lo_sri_${roster.key}_${i + 1}`);
    await prisma.learningObjective.createMany({
      data: TP_LIST.map((tp, i) => ({
        id: loIds[i],
        teachingContextId: tcId,
        code: tp.code,
        description: tp.desc,
        orderIndex: i + 1,
        targetSemester: 1,
        allocatedHours: tp.hours,
      })),
    });

    await prisma.academicPlanItem.createMany({
      data: TP_LIST.map((tp, i) => ({
        id: `prota_sri_${roster.key}_${i + 1}`,
        teachingContextId: tcId,
        learningObjectiveId: loIds[i],
        planType: "PROTA",
        title: `${tp.code} — ${tp.desc.slice(0, 55)}...`,
        targetMonth: 7 + i > 12 ? 12 : 7 + i,
        targetSemester: 1,
        allocatedHours: tp.hours,
        orderIndex: i + 1,
        notes: `Alokasi ${tp.hours} JP; dipadukan dengan Lembar Kerja Peserta Didik (LKPD).`,
      })),
    });

    // Kebijakan Nilai
    const typeIds = {
      tugas: `at_sri_${roster.key}_tugas`,
      uh: `at_sri_${roster.key}_ulangan-harian`,
      sts: `at_sri_${roster.key}_sts`,
      kuis: `at_sri_${roster.key}_kuis-cbt`,
    };
    await prisma.assessmentType.createMany({
      data: [
        { id: typeIds.tugas, teachingContextId: tcId, name: "Tugas Terstruktur", normalizedName: "tugas", category: "ASSIGNMENT", isActive: true },
        { id: typeIds.uh, teachingContextId: tcId, name: "Ulangan Harian", normalizedName: "ulangan-harian", category: "SUMMATIVE", isActive: true },
        { id: typeIds.sts, teachingContextId: tcId, name: "Sumatif Tengah Semester", normalizedName: "sts", category: "MIDTERM", isActive: true },
        { id: typeIds.kuis, teachingContextId: tcId, name: "Kuis CBT Digital", normalizedName: "kuis-cbt", category: "PRACTICE", isActive: true },
      ],
    });

    const gp = await prisma.gradePolicy.create({
      data: { id: `gp_sri_${roster.key}`, teachingContextId: tcId, status: "ACTIVE" },
    });
    await prisma.gradePolicyItem.createMany({
      data: [
        { gradePolicyId: gp.id, assessmentTypeId: typeIds.tugas, weight: 30, sortOrder: 1 },
        { gradePolicyId: gp.id, assessmentTypeId: typeIds.uh, weight: 25, sortOrder: 2 },
        { gradePolicyId: gp.id, assessmentTypeId: typeIds.sts, weight: 25, sortOrder: 3 },
        { gradePolicyId: gp.id, assessmentTypeId: typeIds.kuis, weight: 20, sortOrder: 4 },
      ],
    });

    // 12 Pertemuan Mengajar & Presensi
    const sessions = Array.from({ length: WEEKS }, (_, k) => {
      const w = k + 1;
      return { id: `sess_sri_${roster.key}_${w}`, week: w, date: sessionDate(w, roster.dayOfWeek) };
    });

    await prisma.teachingSession.createMany({
      data: SESSIONS_PLAN.map((sp, k) => {
        const w = k + 1;
        const [, topic, activity, reflection] = sp;
        const date = sessionDate(w, roster.dayOfWeek);
        return {
          id: sessions[k].id,
          teachingContextId: tcId,
          teachingScheduleId: `sched_sri_${roster.key}`,
          date,
          startedAt: atTime(date, roster.startTime),
          endedAt: atTime(date, roster.endTime),
          attendanceRecordedAt: atTime(date, roster.endTime),
          plannedTopic: topic,
          actualTopic: topic,
          activitySummary: activity,
          reflection: `${reflection}${w === WEEKS ? " [Semua berkas presensi dan nilai tengah semester lengkap direkap.]" : ""}`,
          status: "COMPLETED" as const,
        };
      }),
    });

    await prisma.teachingSessionLearningObjective.createMany({
      data: SESSIONS_PLAN.map((sp, k) => {
        const tpIdx = sp[0];
        return {
          teachingSessionId: sessions[k].id,
          learningObjectiveId: loIds[tpIdx - 1],
          snapshotCode: TP_LIST[tpIdx - 1].code,
          snapshotDescription: TP_LIST[tpIdx - 1].desc,
        };
      }),
    });

    await prisma.attendanceRecord.createMany({
      data: sessions.flatMap((sess) =>
        students.map((st, i) => {
          const incident = roster.incidents.find((inc) => inc.idx === i && inc.week === sess.week);
          return {
            teachingSessionId: sess.id,
            studentId: st.id,
            status: incident ? incident.status : ("PRESENT" as AttendanceStatus),
          };
        })
      ),
    });

    // Asesmen & Nilai Terpadu
    const assessPlan: {
      slug: string;
      typeId: string;
      title: string;
      desc: string;
      week: number;
      kind: "tugas" | "uh" | "sts" | "kuis";
      keySeed: number;
      loIdx: number;
    }[] = [
      {
        slug: "tugas1",
        typeId: typeIds.tugas,
        title: "Tugas 1: Operasi Bilangan Bulat Kontekstual",
        desc: "5 soal cerita penerapan suhu, kedalaman laut, dan transaksi perbankan dengan garis bilangan.",
        week: 3,
        kind: "tugas",
        keySeed: 1,
        loIdx: 0,
      },
      {
        slug: "uh1",
        typeId: typeIds.uh,
        title: "UH 1: Bilangan Bulat & Pecahan",
        desc: "Ulangan harian tertulis 45 menit: operasi campuran bilangan bulat dan pecahan.",
        week: 4,
        kind: "uh",
        keySeed: 2,
        loIdx: 0,
      },
      {
        slug: "tugas2",
        typeId: typeIds.tugas,
        title: "Tugas 2: Pemodelan & Penyederhanaan Aljabar",
        desc: "Menyederhanakan ekspresi aljabar suku sejenis dan pemodelan keliling bangun datar.",
        week: 6,
        kind: "tugas",
        keySeed: 3,
        loIdx: 1,
      },
      {
        slug: "sts",
        typeId: typeIds.sts,
        title: "Sumatif Tengah Semester (STS) Ganjil MTK 7",
        desc: "Asesmen tengah semester: TP-7.1 s.d. TP-7.3 (Bilangan Bulat, Pecahan, Aljabar, dan PLSV).",
        week: 8,
        kind: "sts",
        keySeed: 4,
        loIdx: 2,
      },
      {
        slug: "kuis",
        typeId: typeIds.kuis,
        title: "Kuis CBT: Matematika Terapan & Rasio",
        desc: "10 soal pilihan ganda interaktif di lab komputer mengenai rasio, perbandingan, dan skala.",
        week: 10,
        kind: "kuis",
        keySeed: 5,
        loIdx: 3,
      },
    ];

    const assessmentIds = Object.fromEntries(assessPlan.map((a) => [a.slug, `as_sri_${roster.key}_${a.slug}`]));

    await prisma.assessment.createMany({
      data: assessPlan.map((a) => ({
        id: assessmentIds[a.slug],
        teachingContextId: tcId,
        assessmentTypeId: a.typeId,
        teachingSessionId: sessions[a.week - 1].id,
        title: a.title,
        description: a.desc,
        assessmentDate: sessions[a.week - 1].date,
        maxScore: 100,
        minimumPassingScore: 75,
        status: "COMPLETED" as const,
        participantsInitializedAt: sessions[a.week - 1].date,
      })),
    });

    await prisma.assessmentLearningObjective.createMany({
      data: assessPlan.map((a) => ({
        assessmentId: assessmentIds[a.slug],
        learningObjectiveId: loIds[a.loIdx],
        snapshotCode: TP_LIST[a.loIdx].code,
        snapshotDescription: TP_LIST[a.loIdx].desc,
      })),
    });

    await prisma.assessmentResult.createMany({
      data: assessPlan.flatMap((a) =>
        students.map((st, i) => {
          const sc = scoreFor(st.ability, i, a.keySeed, a.kind, st.absences);
          return {
            assessmentId: assessmentIds[a.slug],
            studentId: st.id,
            status: "GRADED" as const,
            rawScore: sc,
            normalizedScore: sc,
            finalScore: sc,
            note: sc < 75 ? "Perlu penguatan konsep dan remedial bertahap." : "Sangat baik, penguasaan konsep tuntas.",
          };
        })
      ),
    });

    // Assignments & Submissions
    const asgDefs = [
      {
        id: `asg_sri_${roster.key}_tugas1`,
        title: "Tugas 1: Operasi Bilangan Bulat Kontekstual",
        desc: "Selesaikan 5 soal cerita penerapan suhu dan garis bilangan. Tulis langkah cara secara runtut dan kirimkan ringkasan hasilnya di sini.",
        issueWeek: 3,
      },
      {
        id: `asg_sri_${roster.key}_tugas2`,
        title: "Tugas 2: Pemodelan & Penyederhanaan Aljabar",
        desc: "Sederhanakan bentuk aljabar dari pola bangun datar pada lembar kerja dan lampirkan jawaban akhir tiap butir.",
        issueWeek: 6,
      },
    ];

    await prisma.assignment.createMany({
      data: [
        ...asgDefs.map((a) => ({
          id: a.id,
          teachingContextId: tcId,
          teachingSessionId: sessions[a.issueWeek - 1].id,
          title: a.title,
          description: a.desc,
          dueDate: atTime(mondayOfWeek(a.issueWeek + 1), "23:59"),
          status: "ACTIVE" as const,
          createdAt: sessions[a.issueWeek - 1].date,
          updatedAt: new Date(),
        })),
        {
          id: `asg_sri_${roster.key}_proyek`,
          teachingContextId: tcId,
          teachingSessionId: sessions[11].id,
          title: "Proyek Mini: Simulasi Wirausaha & Aritmetika Sosial",
          description: "Rancang proposal jualan kelompok kecil (4 orang). Hitung modal awal, perkiraan harga jual, target untung, dan diskon promo.",
          dueDate: new Date("2026-10-23T16:59:00Z"),
          status: "ACTIVE" as const,
          createdAt: sessions[11].date,
          updatedAt: sessions[11].date,
        },
      ],
    });

    const sampleAnswers1 = [
      "Jawaban Tugas 1: No 1 suhu akhir = 7°C, No 2 penyelam ada di kedalaman -18 meter. Langkah garis bilangan terlampir.",
      "Hasil pekerjaan Tugas 1 Bu Sri: No 1 dapat 7°C, No 3 operasi campuran dapat hasil -42. Perhitungan sudah dicek teliti.",
      "Tugas 1 sudah selesai. Analisis perubahan suhu di lembar kerja sudah dilengkapi penjelasan arah pergeseran garis bilangan.",
    ];
    const sampleAnswers2 = [
      "Hasil penyederhanaan aljabar: No 1 = 3x + 5y - 5. Keliling segitiga aljabar = 6a + 4.",
      "Tugas 2 aljabar sudah saya kerjakan. Pengelompokan suku sejenis sudah saya beri warna berbeda agar tidak tertukar.",
      "Bu Sri, jawaban No 1 s.d. 5 sudah rapi. Koefisien dan konstanta sudah dipisah dengan teliti.",
    ];

    await prisma.assignmentSubmission.createMany({
      data: asgDefs.flatMap((asg, defIdx) => {
        const answers = defIdx === 0 ? sampleAnswers1 : sampleAnswers2;
        const keySeed = defIdx === 0 ? 1 : 3;
        const due = atTime(mondayOfWeek(asg.issueWeek + 1), "23:59");
        return students.map((st, i) => {
          const sc = scoreFor(st.ability, i, keySeed, "tugas", st.absences);
          const submittedAt = new Date(due.getTime() - ((i % 5) * 3600 + (i * 120)) * 1000);
          return {
            id: `sub_sri_${roster.key}_${asg.id}_${i + 1}`,
            assignmentId: asg.id,
            studentId: st.id,
            status: "REVIEWED" as const,
            textContent: answers[i % answers.length],
            score: sc,
            feedback: sc >= 85 ? "Langkah pengerjaan runtut, logika hitung akurat. Pertahankan!" : "Sudah cukup baik, lebih teliti pada tanda minus operasi campuran.",
            submittedAt,
            reviewedAt: new Date(due.getTime() + 86400 * 1000),
            reviewedByProfileId: TEACHER.profileId,
            createdAt: submittedAt,
            updatedAt: new Date(),
          };
        });
      }),
    });

    // Kuis CBT (Quiz) + Attempt + Jawaban
    const quizId = `quiz_sri_${roster.key}`;
    await prisma.quiz.create({
      data: {
        id: quizId,
        teachingContextId: tcId,
        title: `Kuis CBT Matematika Kelas ${roster.className} — Rasio, Bilangan & Aljabar`,
        description: "10 soal pilihan ganda digital. Dikerjakan mandiri di laboratorium komputer dalam waktu 40 menit.",
        status: "PUBLISHED",
        durationMinutes: 40,
        shareToken: `MTK-${roster.key.toUpperCase()}-2026`,
        standardScore: 75,
        validFrom: atTime(sessions[9].date, roster.startTime),
        deadline: atTime(sessions[9].date, "23:59"),
        accessMode: "CLASSROOM_PIN",
        classroomPin: "2026",
      },
    });

    await prisma.quizQuestion.createMany({
      data: QUIZ_QUESTIONS.map((q, i) => ({
        id: `qq_sri_${roster.key}_${i + 1}`,
        quizId,
        order: i + 1,
        type: "MULTIPLE_CHOICE" as const,
        text: q.text,
        options: q.options,
        correctIndex: q.correctIndex,
        points: 10,
        explanation: q.explanation,
      })),
    });

    await prisma.quizStudentAccess.createMany({
      data: students.map((s) => ({ quizId, studentId: s.id, pin: STUDENT_PIN })),
    });

    const absentW10Idx = new Set(roster.incidents.filter((inc) => inc.week === 10).map((inc) => inc.idx));
    const attemptRows = students
      .map((st, i) => {
        if (absentW10Idx.has(i)) return null;
        const sc = scoreFor(st.ability, i, 5, "kuis", st.absences);
        const correctCount = Math.round(sc / 10);
        const started = new Date(atTime(sessions[9].date, roster.startTime).getTime() + ((i * 2) % 10) * 60 * 1000);
        const durationMin = 20 + ((i * 3) % 15);
        return {
          id: `qa_sri_${roster.key}_${i + 1}`,
          quizId,
          studentId: st.id,
          status: "SUBMITTED" as const,
          startedAt: started,
          submittedAt: new Date(started.getTime() + durationMin * 60 * 1000),
          score: sc,
          isRemedial: sc < 75,
          questionOrder: Array.from({ length: QUIZ_QUESTIONS.length }, (_, k) => ((k + i) % QUIZ_QUESTIONS.length) + 1),
          correctCount,
          i,
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null);

    await prisma.quizAttempt.createMany({
      data: attemptRows.map((a) => {
        const { correctCount: _c, i: _i, ...rest } = a;
        void _c; void _i;
        return rest;
      }),
    });

    await prisma.quizAnswer.createMany({
      data: attemptRows.flatMap(({ id, i, correctCount }) =>
        QUIZ_QUESTIONS.map((q, j) => {
          const isCorrect = j < correctCount;
          const ci = q.correctIndex;
          const selected = isCorrect ? ci : (ci + 1 + (i % 3)) % q.options.length;
          return {
            attemptId: id,
            questionId: `qq_sri_${roster.key}_${j + 1}`,
            selectedIndex: selected,
            isCorrect,
            score: isCorrect ? 10 : 0,
            feedback: isCorrect ? q.explanation : `Kurang tepat. ${q.explanation}`,
          };
        })
      ),
    });

    // Catatan Monitoring Siswa
    const idxLow = students.findIndex((s) => s.ability <= 70);
    const idxTop = students.findIndex((s) => s.ability >= 92);
    const idxSick = roster.incidents[0].idx;
    const incAlfa = roster.incidents.find((inc) => inc.status === "ABSENT");
    const idxAlfa = incAlfa ? incAlfa.idx : 3;

    const noteDefs = [
      {
        idx: idxLow,
        content: `Nilai STS ananda ${students[idxLow]?.name} masih di bawah batas KKTP (75). Mengalami kendala pada aljabar dasar. Diberikan bimbingan klinik matematika setiap hari Rabu jam istirahat kedua dan modul latihan mandiri.`,
        followUp: true,
        resolved: false,
        date: "2026-09-08T02:00:00Z",
      },
      {
        idx: idxTop,
        content: `Ananda ${students[idxTop]?.name} menunjukkan intuisi matematika yang luar biasa cepat dan akurat (skor stabil 90+). Direkomendasikan mengikuti pembinaan ekstrakurikuler Olimpiade Sains Nasional (OSN) Matematika.`,
        followUp: false,
        resolved: true,
        date: "2026-09-15T02:00:00Z",
      },
      {
        idx: idxSick,
        content: `Ananda ${students[idxSick]?.name} sempat izin sakit 2 kali dalam sebulan. Lembar tugas susulan tetap dikumpulkan lengkap. Perlu perhatian pada kestabilan fisik jelang asesmen akhir semester.`,
        followUp: true,
        resolved: false,
        date: "2026-09-22T02:00:00Z",
      },
      {
        idx: idxAlfa,
        content: `Ananda ${students[idxAlfa]?.name} terpantau alfa pada pekan ke-4/10. Sudah dikonfirmasikan ke guru BK dan orang tua. Tidak ada kendala belajar, komitmen hadir diperbarui.`,
        followUp: true,
        resolved: true,
        date: "2026-09-29T02:00:00Z",
      },
    ].filter((n) => n.idx >= 0 && students[n.idx]);

    await prisma.studentMonitoringNote.createMany({
      data: noteDefs.map((n) => ({
        teachingContextId: tcId,
        studentId: students[n.idx].id,
        content: n.content,
        requiresFollowUp: n.followUp,
        resolvedAt: n.resolved ? new Date(n.date) : null,
        createdAt: new Date(n.date),
        updatedAt: new Date(n.date),
      })),
    });
  }

  console.log("\n✅ SEED BERHASIL LENGKAP!");
  console.log("-------------------------------------------------------------");
  console.log("Sekolah   : SMP Negeri 1 Nusantara (NPSN: 20107788)");
  console.log("Guru      : Ibu Sri Wahyuni, S.Pd.");
  console.log("Email     : guru.mtk@klassa.id");
  console.log("Password  : GuruMtk2026!");
  console.log("Mapel     : Matematika (Kelas 7-A & 7-B)");
  console.log("Total Rombel : 2 Rombel (56 Siswa Aktif)");
  console.log("PIN Siswa : 1234 (untuk semua siswa)");
  console.log("-------------------------------------------------------------");
  console.log("Cakupan data relasional:");
  console.log("- 24 Pertemuan Mengajar (12 sesi per kelas) + Refleksi");
  console.log("- 672 Catatan Presensi (Hadir, Sakit, Izin, Alfa)");
  console.log("- 10 Asesmen (Tugas 1, UH 1, Tugas 2, STS, Kuis CBT) + Nilai Terpadu");
  console.log("- 112 Pengumpulan Tugas Siswa + Umpan Balik Guru");
  console.log("- 2 Kuis CBT Lab (10 Soal PG terstandar) + Jawaban & Analisis");
  console.log("- 8 Catatan Monitoring Khusus (Remedial & Siswa Berbakat OSN)");
  console.log("-------------------------------------------------------------");
}

main()
  .catch((err) => {
    console.error("❌ Gagal seeding:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
