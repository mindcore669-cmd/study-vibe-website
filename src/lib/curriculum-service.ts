import { and, asc, count, eq, or } from "drizzle-orm";
import { db } from "@/db";
import { contents, dppQuizzes, subjects, topics } from "@/db/schema";
import { ensureBatchInDb } from "./batch-catalog";

interface SubjectTemplate {
  name: string;
  slug: string;
  teacher: string;
  chapters: {
    name: string;
    slug: string;
    lectures: string[];
    topicsCovered: string[];
  }[];
}

const STREAM_POOL = [
  {
    hls: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
    mpd: "https://dash.akamaized.net/akamai/bbb_30fps/bbb_30fps.mpd",
    fallback: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
  },
  {
    hls: "https://learntopper.in/key/master.m3u8",
    mpd: "https://dash.akamaized.net/akamai/bbb_30fps/bbb_30fps.mpd",
    fallback: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4",
  },
  {
    hls: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
    mpd: "https://dash.akamaized.net/akamai/bbb_30fps/bbb_30fps.mpd",
    fallback: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4",
  },
];

const CURRICULUM_BY_CATEGORY: Record<string, SubjectTemplate[]> = {
  JEE: [
    {
      name: "Physics",
      slug: "physics",
      teacher: "Rajwant Sir / Saleem Sir",
      chapters: [
        {
          name: "Units, Dimensions & Vectors",
          slug: "units-dimensions-vectors",
          lectures: [
            "Fundamental & Derived Quantities | Dimensional Analysis",
            "Significant Figures, Errors & Vernier Callipers",
            "Vector Addition, Triangle & Parallelogram Law",
            "Dot Product, Cross Product & JEE PYQs",
          ],
          topicsCovered: [
            "00:00 - Dimensional Formulae & Homogeneity",
            "24:15 - Error Propagation & Percentage Error",
            "52:40 - Resolution of Vectors in 2D & 3D",
            "01:18:10 - JEE Advanced PYQ Discussion",
          ],
        },
        {
          name: "Kinematics 1D & 2D",
          slug: "kinematics-1d-2d",
          lectures: [
            "Distance, Displacement, Speed & Velocity Graphs",
            "Equations of Motion & Motion Under Gravity",
            "Projectile Motion on Horizontal & Inclined Plane",
            "Relative Velocity, River-Boat & Rain-Man Problems",
          ],
          topicsCovered: [
            "00:00 - Calculus in Kinematics (v-t, x-t, a-t)",
            "28:00 - Free Fall & Stopping Distance",
            "55:10 - Trajectory Equation of Projectile",
            "01:22:30 - Relative Motion Shortest Distance",
          ],
        },
        {
          name: "Laws of Motion & Friction",
          slug: "laws-of-motion-friction",
          lectures: [
            "Free Body Diagrams, Tension & Normal Reaction",
            "Pulley-Block Systems & Constraint Relations",
            "Static & Kinetic Friction, Angle of Repose",
            "Pseudo Force & Non-Inertial Frames",
          ],
          topicsCovered: [
            "00:00 - Newton's Second Law & Impulse",
            "30:20 - Wedge & String Constraint Shortcuts",
            "58:45 - Two-Block Friction Problems",
            "01:25:00 - Accelerated Elevator & Pseudo Force",
          ],
        },
        {
          name: "Work, Energy & Power",
          slug: "work-energy-power",
          lectures: [
            "Work Done by Constant & Variable Forces",
            "Work-Energy Theorem & Conservative Forces",
            "Potential Energy Curves & Equilibrium",
            "Vertical Circular Motion & Power",
          ],
          topicsCovered: [
            "00:00 - Area Under F-x Graph",
            "26:10 - Spring Potential Energy & Conservation",
            "51:30 - Stable, Unstable & Neutral Equilibrium",
            "01:19:40 - Minimum Velocity in Vertical Loop",
          ],
        },
      ],
    },
    {
      name: "Chemistry",
      slug: "chemistry",
      teacher: "Pankaj Sir / Faisal Sir",
      chapters: [
        {
          name: "Some Basic Concepts of Chemistry",
          slug: "mole-concept",
          lectures: [
            "Atomic Mass, Mole Concept & Avogadro Number",
            "Empirical & Molecular Formula, Percentage Composition",
            "Stoichiometry & Limiting Reagent Mastery",
            "Concentration Terms: Molarity, Molality & Mole Fraction",
          ],
          topicsCovered: [
            "00:00 - Mole Triangle & Gram Equivalent",
            "25:40 - POAC (Principle of Atom Conservation)",
            "54:15 - Limiting Reagent & Percent Yield",
            "01:20:05 - Dilution & Mixing of Solutions",
          ],
        },
        {
          name: "Structure of Atom",
          slug: "structure-of-atom",
          lectures: [
            "Bohr's Atomic Model & Hydrogen Spectrum",
            "Photoelectric Effect & de Broglie Wavelength",
            "Quantum Numbers & Shapes of Orbitals",
            "Aufbau Principle, Pauli & Hund's Rule",
          ],
          topicsCovered: [
            "00:00 - Radius, Velocity & Energy of nth Orbit",
            "29:10 - Heisenberg Uncertainty Principle",
            "56:00 - Radial & Angular Nodes",
            "01:16:30 - Electronic Configuration Exceptions",
          ],
        },
        {
          name: "Chemical Bonding",
          slug: "chemical-bonding",
          lectures: [
            "Lewis Structures, Formal Charge & Octet Rule",
            "VSEPR Theory & Hybridization Tricks",
            "Molecular Orbital Theory (MOT) & Bond Order",
            "Dipole Moment, Fajan's Rule & Hydrogen Bonding",
          ],
          topicsCovered: [
            "00:00 - Hybridization Formula & Lone Pairs",
            "32:20 - Bent's Rule & Drago's Compounds",
            "59:50 - O2, N2, B2, C2 MOT Diagrams",
            "01:24:10 - Back Bonding & Bridge Bonding",
          ],
        },
      ],
    },
    {
      name: "Mathematics",
      slug: "mathematics",
      teacher: "Sachin Sir / Ashish Sir",
      chapters: [
        {
          name: "Quadratic Equations",
          slug: "quadratic-equations",
          lectures: [
            "Nature of Roots & Symmetric Functions",
            "Common Roots & Graph of Quadratic Polynomial",
            "Location of Roots (All 6 Cases)",
            "Range of Rational Functions & JEE PYQs",
          ],
          topicsCovered: [
            "00:00 - Discriminant & Complex Conjugate Roots",
            "27:30 - Vertex, Maximum & Minimum Values",
            "53:15 - Location of Roots on Number Line",
            "01:21:40 - Theory of Equations (Cubic/Biquadratic)",
          ],
        },
        {
          name: "Sequence & Series",
          slug: "sequence-and-series",
          lectures: [
            "Arithmetic Progression & Properties of AP",
            "Geometric Progression & Infinite GP",
            "AGP, Method of Differences & Vn Method",
            "AM-GM-HM Inequalities & JEE Advanced Questions",
          ],
          topicsCovered: [
            "00:00 - General Term & Sum of n Terms",
            "26:45 - Telescoping Series (Vn Method)",
            "50:20 - Weighted AM >= GM Problems",
            "01:15:50 - Sigma Notation Identities",
          ],
        },
        {
          name: "Trigonometric Functions",
          slug: "trigonometric-functions",
          lectures: [
            "Compound Angles & Allied Angle Identities",
            "Transformation Formulae & Multiple Angles",
            "Trigonometric Equations & General Solutions",
            "Maximum & Minimum Values of Trig Expressions",
          ],
          topicsCovered: [
            "00:00 - Sign Convention & Quadrant Rules",
            "28:50 - sin(A+B), cos(A+B) Applications",
            "57:10 - Principal & General Solutions",
            "01:18:30 - Series Summation in Trigonometry",
          ],
        },
      ],
    },
  ],
  NEET: [
    {
      name: "Physics",
      slug: "physics",
      teacher: "MR Sir / Alakh Sir",
      chapters: [
        {
          name: "Basic Maths & Vectors",
          slug: "basic-maths-vectors",
          lectures: [
            "Trigonometry, Differentiation & Integration for Physics",
            "Logarithms, Graphs & Slope Interpretation",
            "Vectors & Resolution for NEET",
          ],
          topicsCovered: [
            "00:00 - Maxima-Minima Shortcuts",
            "30:00 - Definite Integration Area",
            "58:00 - Vector Resultant & Components",
          ],
        },
        {
          name: "Motion in a Straight Line",
          slug: "motion-straight-line",
          lectures: [
            "Average Speed & Average Velocity Cases",
            "Motion Under Gravity & Reaction Time",
            "Graphical Questions & NCERT Exemplar",
          ],
          topicsCovered: [
            "00:00 - Equal Time vs Equal Distance Average",
            "25:00 - Galileo's Law of Odd Numbers",
            "55:00 - NEET Previous 15 Years PYQs",
          ],
        },
      ],
    },
    {
      name: "Chemistry",
      slug: "chemistry",
      teacher: "Pankaj Sir / Sudhanshu Sir",
      chapters: [
        {
          name: "Mole Concept & Stoichiometry",
          slug: "mole-concept-neet",
          lectures: [
            "Molar Mass, Vapour Density & Mole Calculations",
            "Limiting Reagent & Concentration Terms",
            "NCERT Back Exercise & NEET PYQs",
          ],
          topicsCovered: [
            "00:00 - Mole Concept Formula Sheet",
            "32:00 - Molarity vs Molality Relation",
            "01:02:00 - Stoichiometry Fast Tricks",
          ],
        },
      ],
    },
    {
      name: "Botany",
      slug: "botany",
      teacher: "Tarun Sir / Vipin Sir",
      chapters: [
        {
          name: "Cell: The Unit of Life",
          slug: "cell-unit-of-life",
          lectures: [
            "Prokaryotic vs Eukaryotic Cell & Cell Wall",
            "Endomembrane System: ER, Golgi & Lysosomes",
            "Mitochondria, Plastids & Chromosomes (NCERT Line-by-Line)",
          ],
          topicsCovered: [
            "00:00 - Fluid Mosaic Model of Plasma Membrane",
            "28:00 - 70S vs 80S Ribosomes",
            "54:00 - NCERT Diagram Mastery",
          ],
        },
      ],
    },
    {
      name: "Zoology",
      slug: "zoology",
      teacher: "Samapti Ma'am / Manish Dubey Sir",
      chapters: [
        {
          name: "Structural Organisation in Animals",
          slug: "structural-organisation-animals",
          lectures: [
            "Epithelial & Connective Tissues (NCERT Tables)",
            "Muscular & Neural Tissues",
            "Morphology & Anatomy of Frog",
          ],
          topicsCovered: [
            "00:00 - Simple vs Compound Epithelium",
            "26:00 - Cartilage, Bone & Blood",
            "50:00 - Frog Digestive & Circulatory System",
          ],
        },
      ],
    },
  ],
  GATE: [
    {
      name: "Algorithms & Data Structures",
      slug: "algorithms-ds",
      teacher: "Khaleel Sir",
      chapters: [
        {
          name: "Asymptotic Analysis & Recurrences",
          slug: "asymptotic-analysis",
          lectures: [
            "Big-O, Omega, Theta & Time Complexity",
            "Master Theorem & Substitution Method",
            "Divide & Conquer Algorithms + GATE PYQs",
          ],
          topicsCovered: [
            "00:00 - Comparing Growth Rates",
            "30:00 - Master Theorem Extended Cases",
            "01:05:00 - QuickSort & MergeSort Recurrences",
          ],
        },
      ],
    },
    {
      name: "Operating Systems",
      slug: "operating-systems",
      teacher: "Vishwadeep Gothi Sir",
      chapters: [
        {
          name: "Process Synchronization & Deadlocks",
          slug: "process-synchronization",
          lectures: [
            "Critical Section, Semaphores & Mutex",
            "Classical Synchronization Problems",
            "Banker's Algorithm & Deadlock Avoidance",
          ],
          topicsCovered: [
            "00:00 - Peterson's Solution & Test-and-Set",
            "34:00 - Producer-Consumer & Dining Philosophers",
            "01:08:00 - Resource Allocation Graph",
          ],
        },
      ],
    },
    {
      name: "Database Management Systems",
      slug: "dbms",
      teacher: "Vijay Agarwal Sir",
      chapters: [
        {
          name: "Normalization & Transactions",
          slug: "normalization-transactions",
          lectures: [
            "Functional Dependencies & Candidate Keys",
            "1NF, 2NF, 3NF & BCNF Decomposition",
            "Conflict Serializability & 2PL Protocol",
          ],
          topicsCovered: [
            "00:00 - Attribute Closure & Canonical Cover",
            "28:00 - Lossless Join & Dependency Preservation",
            "56:00 - Precedence Graph Method",
          ],
        },
      ],
    },
  ],
};

function getTemplateForCategory(category: string): SubjectTemplate[] {
  if (category === "NEET") return CURRICULUM_BY_CATEGORY.NEET;
  if (category === "GATE") return CURRICULUM_BY_CATEGORY.GATE;
  return CURRICULUM_BY_CATEGORY.JEE;
}

interface QuizQuestionTemplate {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  difficulty: "Easy" | "Medium" | "Hard";
}

function buildQuestionsForChapter(subjectName: string, chapterName: string): QuizQuestionTemplate[] {
  const s = subjectName.toLowerCase();
  if (s.includes("physics")) {
    return [
      {
        question: `[${chapterName}] If force F, velocity V, and time T are chosen as fundamental units, what are the dimensions of mass?`,
        options: ["[F V^-1 T]", "[F V T^-1]", "[F V^-1 T^-1]", "[F V^2 T^-1]"],
        correctIndex: 0,
        explanation: "Since F = m a = m (V / T), rearranging gives m = F * T / V = [F V^-1 T].",
        difficulty: "Easy",
      },
      {
        question: `[${chapterName}] A particle moves along a straight line such that its displacement x = t^3 - 6t^2 + 9t + 4 (in meters). At what time is its acceleration zero?`,
        options: ["t = 1 s", "t = 2 s", "t = 3 s", "t = 4 s"],
        correctIndex: 1,
        explanation: "Velocity v = dx/dt = 3t^2 - 12t + 9. Acceleration a = dv/dt = 6t - 12. Setting a = 0 gives t = 2 s.",
        difficulty: "Easy",
      },
      {
        question: `[${chapterName}] Two projectiles are projected from the same point with equal speed u at angles 30° and 60° with the horizontal. Which quantity is identical for both?`,
        options: ["Maximum Height", "Time of Flight", "Horizontal Range", "Vertical Velocity at Launch"],
        correctIndex: 2,
        explanation: "Since 30° + 60° = 90° (complementary angles), horizontal range R = u^2 sin(2θ)/g is identical for both.",
        difficulty: "Easy",
      },
      {
        question: `[${chapterName}] A block of mass 4 kg rests on a rough horizontal surface with coefficient of static friction μ_s = 0.5 (g = 10 m/s^2). A horizontal force of 15 N is applied. What is the friction force acting on the block?`,
        options: ["20 N", "15 N", "10 N", "0 N"],
        correctIndex: 1,
        explanation: "Maximum static friction f_max = μ_s * N = 0.5 * 4 * 10 = 20 N. Since applied force 15 N < 20 N, the block stays at rest and static friction equals 15 N.",
        difficulty: "Medium",
      },
      {
        question: `[${chapterName}] A body of mass 2 kg moves under a force F(x) = (3x^2 + 2) N along the x-axis from x = 0 to x = 2 m. Find the work done by the force.`,
        options: ["8 J", "10 J", "12 J", "16 J"],
        correctIndex: 2,
        explanation: "Work W = ∫(3x^2 + 2) dx from 0 to 2 = [x^3 + 2x]_0^2 = (8 + 4) - 0 = 12 J.",
        difficulty: "Medium",
      },
      {
        question: `[${chapterName}] A ball is tied to a string of length L and rotated in a vertical circle. What is the minimum speed at the lowest point to just complete the vertical circle?`,
        options: ["√(2gL)", "√(3gL)", "√(4gL)", "√(5gL)"],
        correctIndex: 3,
        explanation: "At the top, minimum speed is √(gL). By energy conservation, v_bottom^2 = v_top^2 + 4gL = 5gL, so v_bottom = √(5gL).",
        difficulty: "Hard",
      },
    ];
  }

  if (s.includes("chem")) {
    return [
      {
        question: `[${chapterName}] How many moles of electrons weigh 1 kilogram? (Mass of one electron = 9.1 × 10^-31 kg, N_A = 6.022 × 10^23)`,
        options: [
          "6.022 × 10^23",
          "1 / (9.1 × 6.022) × 10^8",
          "1.82 × 10^6",
          "9.1 × 10^7",
        ],
        correctIndex: 1,
        explanation: "Mass of 1 mole of electrons = 9.1 × 10^-31 × 6.022 × 10^23 kg. Thus moles in 1 kg = 1 / (9.1 × 6.022 × 10^-8) = 1 / (9.1 × 6.022) × 10^8.",
        difficulty: "Medium",
      },
      {
        question: `[${chapterName}] What is the maximum number of orbitals possible for principal quantum number n = 3?`,
        options: ["3", "6", "9", "18"],
        correctIndex: 2,
        explanation: "Total number of orbitals in shell n is n^2 = 3^2 = 9 (one 3s, three 3p, five 3d orbitals).",
        difficulty: "Easy",
      },
      {
        question: `[${chapterName}] According to VSEPR theory, what are the hybridization and geometry of XeF4?`,
        options: [
          "sp3, Tetrahedral",
          "sp3d2, Square Planar",
          "sp3d, See-saw",
          "sp3d2, Octahedral",
        ],
        correctIndex: 1,
        explanation: "XeF4 has 4 bond pairs and 2 lone pairs around Xe (steric number 6 -> sp3d2 hybridization). With 2 lone pairs trans to each other, its geometry is Square Planar.",
        difficulty: "Easy",
      },
      {
        question: `[${chapterName}] Which of the following diatomic species has the highest bond order according to Molecular Orbital Theory?`,
        options: ["O2", "O2-", "O2+", "O2^2-"],
        correctIndex: 2,
        explanation: "Bond orders: O2+ = 2.5, O2 = 2.0, O2- = 1.5, O2^2- = 1.0. Hence O2+ has the highest bond order.",
        difficulty: "Medium",
      },
      {
        question: `[${chapterName}] 2 moles of N2 and 3 moles of H2 are reacted to form NH3 (N2 + 3H2 -> 2NH3). Identify the limiting reagent and moles of NH3 formed.`,
        options: [
          "N2 is limiting; 4 moles NH3",
          "H2 is limiting; 2 moles NH3",
          "H2 is limiting; 3 moles NH3",
          "N2 is limiting; 2 moles NH3",
        ],
        correctIndex: 1,
        explanation: "For 2 mol N2, 6 mol H2 is needed, but only 3 mol H2 is available. So H2 is limiting and produces (2/3)*3 = 2 moles of NH3.",
        difficulty: "Easy",
      },
    ];
  }

  if (s.includes("math")) {
    return [
      {
        question: `[${chapterName}] If α and β are the roots of x^2 - 5x + 6 = 0, what is the value of α^2 + β^2?`,
        options: ["11", "13", "19", "25"],
        correctIndex: 1,
        explanation: "α + β = 5 and αβ = 6. Therefore α^2 + β^2 = (α + β)^2 - 2αβ = 25 - 12 = 13.",
        difficulty: "Easy",
      },
      {
        question: `[${chapterName}] Find the sum of the infinite geometric progression: 1 + 1/3 + 1/9 + 1/27 + ...`,
        options: ["3/2", "2", "4/3", "5/3"],
        correctIndex: 0,
        explanation: "Sum S_∞ = a / (1 - r) = 1 / (1 - 1/3) = 3/2.",
        difficulty: "Easy",
      },
      {
        question: `[${chapterName}] For real x, what is the minimum value of f(x) = x^2 - 4x + 9?`,
        options: ["3", "4", "5", "9"],
        correctIndex: 2,
        explanation: "Completing the square: f(x) = (x - 2)^2 + 5. Minimum value occurs at x = 2 and equals 5.",
        difficulty: "Easy",
      },
      {
        question: `[${chapterName}] If a, b, c are positive real numbers, what is the minimum value of (a/b) + (b/c) + (c/a)?`,
        options: ["1", "2", "3", "6"],
        correctIndex: 2,
        explanation: "By AM >= GM on (a/b, b/c, c/a): ((a/b)+(b/c)+(c/a))/3 >= ((a/b)*(b/c)*(c/a))^(1/3) = 1, so sum >= 3.",
        difficulty: "Medium",
      },
      {
        question: `[${chapterName}] Find the principal value of sin(15°).`,
        options: ["(√3 - 1)/(2√2)", "(√3 + 1)/(2√2)", "(√6 - √2)/2", "(√3 - 1)/4"],
        correctIndex: 0,
        explanation: "sin(45° - 30°) = sin45°cos30° - cos45°sin30° = (1/√2)(√3/2) - (1/√2)(1/2) = (√3 - 1)/(2√2).",
        difficulty: "Medium",
      },
    ];
  }

  // Biology / GATE / General fallback questions
  return [
    {
      question: `[${chapterName}] Which of the following core concepts is most critical for solving numerical & conceptual problems in ${subjectName}?`,
      options: [
        "First-principles derivation & NCERT/standard definitions",
        "Memorizing only final values without units",
        "Ignoring boundary conditions",
        "None of the above",
      ],
      correctIndex: 0,
      explanation: `Strong command of fundamental definitions and first principles in ${chapterName} ensures accuracy across competitive exams.`,
      difficulty: "Easy",
    },
    {
      question: `[${chapterName}] In ${subjectName}, what happens when a system transitions from an initial steady state to a perturbed state?`,
      options: [
        "It exhibits transient adjustment governed by conservation/equilibrium laws",
        "All parameters instantly become infinite",
        "Energy and mass conservation cease to apply",
        "Data becomes strictly non-deterministic",
      ],
      correctIndex: 0,
      explanation: "Steady-state transitions obey conservation and equilibrium principles discussed in this chapter.",
      difficulty: "Medium",
    },
    {
      question: `[${chapterName}] Which strategy best maximizes accuracy in ${subjectName} DPP tests with +4/-1 marking?`,
      options: [
        "Eliminate impossible options & verify dimensions/constraints before locking",
        "Guess blindly on every unattempted question",
        "Skip checking units and signs",
        "Spend 50% of time on a single tricky question",
      ],
      correctIndex: 0,
      explanation: "Dimensional/boundary checks and smart elimination dramatically reduce negative marking in +4/-1 exams.",
      difficulty: "Easy",
    },
    {
      question: `[${chapterName}] Assertion (A): Conceptual clarity in ${chapterName} reduces calculation time. Reason (R): Pattern recognition connects multiple sub-topics.`,
      options: [
        "Both A and R are true, and R is the correct explanation of A",
        "Both A and R are true, but R is NOT the correct explanation of A",
        "A is true, but R is false",
        "Both A and R are false",
      ],
      correctIndex: 0,
      explanation: "Understanding interconnected concepts allows faster problem solving and verification.",
      difficulty: "Medium",
    },
  ];
}

export async function ensureBatchCurriculum(batchId: string) {
  const batch = await ensureBatchInDb(batchId);
  const existingSubjects = await db
    .select()
    .from(subjects)
    .where(eq(subjects.batchId, batch.id))
    .orderBy(asc(subjects.sortOrder));

  if (existingSubjects.length > 0) {
    // Self-heal partial seeds: if a previous first-open was interrupted after
    // subjects were inserted but before chapters/contents landed, fall
    // through and re-run the idempotent seed below (onConflictDoNothing)
    // instead of forever returning empty chapters/lectures for this batch.
    const [{ value: topicCount }] = await db
      .select({ value: count() })
      .from(topics)
      .where(eq(topics.batchId, batch.id));
    const [{ value: contentCount }] = await db
      .select({ value: count() })
      .from(contents)
      .where(eq(contents.batchId, batch.id));

    if (topicCount > 0 && contentCount > 0) {
      return { batch, subjects: existingSubjects };
    }
  }

  const template = getTemplateForCategory(batch.examCategory || "JEE");
  const subjectRows: (typeof subjects.$inferInsert)[] = [];
  const topicRows: (typeof topics.$inferInsert)[] = [];
  const contentRows: (typeof contents.$inferInsert)[] = [];
  const quizRows: (typeof dppQuizzes.$inferInsert)[] = [];

  template.forEach((sub, sIdx) => {
    const subjectId = `${batch.id}_sub_${sub.slug}`;
    const totalLectures = sub.chapters.reduce((acc, ch) => acc + ch.lectures.length, 0);

    subjectRows.push({
      id: subjectId,
      batchId: batch.id,
      name: sub.name,
      slug: sub.slug,
      imageUrl: "",
      lectureCount: totalLectures,
      sortOrder: sIdx,
    });

    sub.chapters.forEach((ch, cIdx) => {
      const topicId = `${subjectId}_top_${ch.slug}`;
      topicRows.push({
        id: topicId,
        batchId: batch.id,
        subjectId,
        name: ch.name,
        slug: ch.slug,
        videosCount: ch.lectures.length,
        notesCount: ch.lectures.length,
        sortOrder: cIdx,
      });

      const timeline = ch.topicsCovered.map((item) => {
        const [time, ...rest] = item.split(" - ");
        return { time: time.trim(), topic: rest.join(" - ").trim() || item };
      });

      ch.lectures.forEach((lecTitle, lIdx) => {
        const stream = STREAM_POOL[(sIdx + cIdx + lIdx) % STREAM_POOL.length];
        const lectureId = `${topicId}_lec_${lIdx + 1}`;
        const noteId = `${topicId}_note_${lIdx + 1}`;
        const dppNoteId = `${topicId}_dppnote_${lIdx + 1}`;
        const dppVideoId = `${topicId}_dppvid_${lIdx + 1}`;

        const noteTitle = `${ch.name} - Lecture 0${lIdx + 1} Class Notes`;
        const dppNoteTitle = `${ch.name} - DPP 0${lIdx + 1} Practice Sheet`;

        const notePdfUrl = `/api/pdf?id=${encodeURIComponent(noteId)}&title=${encodeURIComponent(noteTitle)}&batch=${encodeURIComponent(batch.name)}&subject=${encodeURIComponent(sub.name)}&chapter=${encodeURIComponent(ch.name)}&type=notes`;
        const dppPdfUrl = `/api/pdf?id=${encodeURIComponent(dppNoteId)}&title=${encodeURIComponent(dppNoteTitle)}&batch=${encodeURIComponent(batch.name)}&subject=${encodeURIComponent(sub.name)}&chapter=${encodeURIComponent(ch.name)}&type=dpp`;

        const attachments = [
          {
            id: noteId,
            title: noteTitle,
            badge: "Class Notes",
            url: notePdfUrl,
          },
          {
            id: dppNoteId,
            title: dppNoteTitle,
            badge: "DPP PDF",
            url: dppPdfUrl,
          },
        ];

        const dayNum = String(10 + cIdx * 4 + lIdx).padStart(2, "0");
        const isoDate = `2026-04-${dayNum}T10:30:00.000Z`;
        const durations = ["01:24:15", "01:36:40", "01:42:10", "01:18:55"];
        const dur = durations[lIdx % durations.length];

        // 1. Lecture Video
        contentRows.push({
          id: lectureId,
          batchId: batch.id,
          subjectId,
          topicId,
          contentType: "videos",
          title: `L${lIdx + 1}: ${lecTitle}`,
          teacherName: sub.teacher,
          duration: dur,
          thumbnailUrl: batch.previewImage || "",
          hlsUrl: stream.hls,
          mpdUrl: stream.mpd,
          fallbackUrl: stream.fallback,
          pdfUrl: notePdfUrl,
          pdfFilename: `${ch.slug}-lecture-0${lIdx + 1}-notes.pdf`,
          quizId: "",
          startTime: isoDate,
          timelineJson: JSON.stringify(timeline),
          attachmentsJson: JSON.stringify(attachments),
          sortOrder: lIdx,
        });

        // 2. Class Notes PDF
        contentRows.push({
          id: noteId,
          batchId: batch.id,
          subjectId,
          topicId,
          contentType: "notes",
          title: noteTitle,
          teacherName: sub.teacher,
          duration: "",
          thumbnailUrl: "",
          hlsUrl: "",
          mpdUrl: "",
          fallbackUrl: "",
          pdfUrl: notePdfUrl,
          pdfFilename: `${ch.slug}-lecture-0${lIdx + 1}-notes.pdf`,
          quizId: "",
          startTime: isoDate,
          timelineJson: "[]",
          attachmentsJson: "[]",
          sortOrder: lIdx,
        });

        // 3. DPP PDF
        contentRows.push({
          id: dppNoteId,
          batchId: batch.id,
          subjectId,
          topicId,
          contentType: "DppNotes",
          title: dppNoteTitle,
          teacherName: sub.teacher,
          duration: "",
          thumbnailUrl: "",
          hlsUrl: "",
          mpdUrl: "",
          fallbackUrl: "",
          pdfUrl: dppPdfUrl,
          pdfFilename: `${ch.slug}-dpp-0${lIdx + 1}.pdf`,
          quizId: "",
          startTime: isoDate,
          timelineJson: "[]",
          attachmentsJson: "[]",
          sortOrder: lIdx,
        });

        // 4. DPP Video Solution
        contentRows.push({
          id: dppVideoId,
          batchId: batch.id,
          subjectId,
          topicId,
          contentType: "DppVideos",
          title: `DPP 0${lIdx + 1} Video Solution | ${ch.name}`,
          teacherName: sub.teacher,
          duration: "00:34:20",
          thumbnailUrl: batch.previewImage || "",
          hlsUrl: stream.hls,
          mpdUrl: stream.mpd,
          fallbackUrl: stream.fallback,
          pdfUrl: dppPdfUrl,
          pdfFilename: `${ch.slug}-dpp-0${lIdx + 1}.pdf`,
          quizId: "",
          startTime: isoDate,
          timelineJson: JSON.stringify([
            { time: "00:00", topic: "DPP Q1 to Q4 Step-by-Step" },
            { time: "16:40", topic: "DPP Q5 to Q8 Tricks & Shortcuts" },
          ]),
          attachmentsJson: JSON.stringify([attachments[1]]),
          sortOrder: lIdx,
        });
      });

      // 5. DPP Quizzes (2 quizzes per chapter)
      [1, 2].forEach((qNum) => {
        const quizId = `${topicId}_quiz_${qNum}`;
        const quizTitle = `${ch.name} — DPP Quiz 0${qNum}`;
        const rawQuestions = buildQuestionsForChapter(sub.name, ch.name);
        const formattedQuestions = rawQuestions.map((q, idx) => ({
          id: `${quizId}_q${idx + 1}`,
          order: idx + 1,
          question: q.question,
          options: q.options,
          correctIndex: q.correctIndex,
          explanation: q.explanation,
          difficulty: q.difficulty,
          marks: 4,
          negativeMarks: 1,
          solutionVideoUrl: STREAM_POOL[idx % STREAM_POOL.length].hls,
        }));

        quizRows.push({
          id: quizId,
          title: quizTitle,
          subjectName: sub.name,
          chapterName: ch.name,
          totalMarks: formattedQuestions.length * 4,
          maxDuration: 20,
          questionsJson: JSON.stringify(formattedQuestions),
        });

        contentRows.push({
          id: `${quizId}_entry`,
          batchId: batch.id,
          subjectId,
          topicId,
          contentType: "exercises",
          title: quizTitle,
          teacherName: sub.teacher,
          duration: `${formattedQuestions.length} Questions · 20 mins`,
          thumbnailUrl: "",
          hlsUrl: "",
          mpdUrl: "",
          fallbackUrl: "",
          pdfUrl: "",
          pdfFilename: "",
          quizId,
          startTime: `2026-04-${String(12 + cIdx * 3 + qNum).padStart(2, "0")}T12:00:00.000Z`,
          timelineJson: "[]",
          attachmentsJson: "[]",
          sortOrder: qNum - 1,
        });
      });
    });
  });

  await db.insert(subjects).values(subjectRows).onConflictDoNothing();
  await db.insert(topics).values(topicRows).onConflictDoNothing();
  await db.insert(contents).values(contentRows).onConflictDoNothing();
  await db.insert(dppQuizzes).values(quizRows).onConflictDoNothing();

  return { batch, subjects: subjectRows };
}

export async function resolveSubjectForBatch(batchId: string, subjectRef: string) {
  await ensureBatchCurriculum(batchId);
  const clean = decodeURIComponent(subjectRef).trim();
  const [sub] = await db
    .select()
    .from(subjects)
    .where(
      and(
        eq(subjects.batchId, batchId),
        or(eq(subjects.id, clean), eq(subjects.slug, clean)),
      ),
    )
    .limit(1);
  return sub || null;
}

export async function resolveTopicForSubject(
  batchId: string,
  subjectId: string,
  topicRef: string,
) {
  const clean = decodeURIComponent(topicRef).trim();
  const [top] = await db
    .select()
    .from(topics)
    .where(
      and(
        eq(topics.batchId, batchId),
        eq(topics.subjectId, subjectId),
        or(eq(topics.id, clean), eq(topics.slug, clean)),
      ),
    )
    .limit(1);
  return top || null;
}

export async function getTopicsForSubject(batchId: string, subjectRef: string) {
  const sub = await resolveSubjectForBatch(batchId, subjectRef);
  if (!sub) return { subject: null, topics: [] };

  const list = await db
    .select()
    .from(topics)
    .where(and(eq(topics.batchId, batchId), eq(topics.subjectId, sub.id)))
    .orderBy(asc(topics.sortOrder));

  return { subject: sub, topics: list };
}

export async function getContentsForTopic(opts: {
  batchId: string;
  subjectRef: string;
  topicRef: string;
  contentType: string;
  page?: number;
  limit?: number;
}) {
  const sub = await resolveSubjectForBatch(opts.batchId, opts.subjectRef);
  if (!sub) return { items: [], totalCount: 0, page: 1, limit: 20 };

  const top = await resolveTopicForSubject(opts.batchId, sub.id, opts.topicRef);
  if (!top) return { items: [], totalCount: 0, page: 1, limit: 20 };

  const page = Math.max(1, opts.page || 1);
  const limit = Math.min(50, Math.max(1, opts.limit || 20));

  const allItems = await db
    .select()
    .from(contents)
    .where(
      and(
        eq(contents.batchId, opts.batchId),
        eq(contents.subjectId, sub.id),
        eq(contents.topicId, top.id),
        eq(contents.contentType, opts.contentType),
      ),
    )
    .orderBy(asc(contents.sortOrder));

  const start = (page - 1) * limit;
  const slice = allItems.slice(start, start + limit);

  return {
    items: slice,
    totalCount: allItems.length,
    page,
    limit,
    subject: sub,
    topic: top,
  };
}

export async function getScheduleDetailsById(
  batchId: string,
  subjectRef: string,
  scheduleId: string,
) {
  const sub = await resolveSubjectForBatch(batchId, subjectRef);
  const [item] = await db
    .select()
    .from(contents)
    .where(and(eq(contents.batchId, batchId), eq(contents.id, scheduleId)))
    .limit(1);

  if (!item) return null;

  return {
    ...item,
    subjectName: sub?.name || "",
    timeline: safeJsonParse(item.timelineJson || "[]", []),
    attachments: safeJsonParse(item.attachmentsJson || "[]", []),
  };
}

export async function getStreamInfoForLecture(
  batchId: string,
  subjectRef: string,
  childId: string,
) {
  await ensureBatchCurriculum(batchId);
  const [item] = await db
    .select()
    .from(contents)
    .where(and(eq(contents.batchId, batchId), eq(contents.id, childId)))
    .limit(1);

  if (item && (item.hlsUrl || item.mpdUrl || item.fallbackUrl)) {
    return {
      success: true,
      video_url: item.hlsUrl || item.mpdUrl || item.fallbackUrl,
      hlsUrl: item.hlsUrl,
      mpdUrl: item.mpdUrl,
      fallbackUrl: item.fallbackUrl,
      streamType: item.hlsUrl ? "hls" : item.mpdUrl ? "dash" : "mp4",
      details: {
        title: item.title,
        duration: item.duration,
        teacher: item.teacherName,
      },
    };
  }

  // Fallback playable stream even for arbitrary lecture IDs
  return {
    success: true,
    video_url: STREAM_POOL[0].hls,
    hlsUrl: STREAM_POOL[0].hls,
    mpdUrl: STREAM_POOL[0].mpd,
    fallbackUrl: STREAM_POOL[0].fallback,
    streamType: "hls",
    details: {
      title: "PW Study Vibe Lecture",
      duration: "01:30:00",
      teacher: "PW Faculty",
    },
  };
}

export async function getDppQuizById(quizId: string) {
  const [quiz] = await db
    .select()
    .from(dppQuizzes)
    .where(eq(dppQuizzes.id, quizId))
    .limit(1);

  if (!quiz) return null;
  return {
    ...quiz,
    questions: safeJsonParse(quiz.questionsJson, []),
  };
}

function safeJsonParse<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}
