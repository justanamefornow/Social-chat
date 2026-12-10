import {
  AboutTrajectoryData,
  FeedPost,
  LearningArticle,
  LearningDiscipline,
  LearningState,
  StatusUpdate,
} from '../types/social';
import { GENERATED_ASSETS, OFFLINE_GIF_PRESETS } from './socialSeedData';

function hoursAgo(h: number): string {
  return new Date(Date.now() - h * 3_600_000).toISOString();
}

export function createSeededLearningState(): LearningState {
  const disciplines: LearningDiscipline[] = [
    {
      id: 'philosophy',
      name: 'Philosophy',
      icon: '🏛️',
      accentColor: '#8b5cf6',
      description: 'First principles of knowledge, value, practical wisdom, and the nature of reality.',
      overviewMarkdown:
        'Philosophy trains precision of thought: distinguishing justified belief from intuition, clarifying ethical trade-offs, and mapping the conceptual foundations underlying science and civic life.',
    },
    {
      id: 'maths_science',
      name: 'Maths & Science',
      icon: '🔬',
      accentColor: '#3b82f6',
      description: 'Formal reasoning, physical laws, and complex adaptive systems.',
      overviewMarkdown:
        'From symbolic deduction to thermodynamics and feedback loops, this discipline explores the mathematical structures and empirical regularities that govern physical and engineered systems.',
    },
    {
      id: 'health_psychology',
      name: 'Health & Psychology',
      icon: '🧠',
      accentColor: '#10b981',
      description: 'Cognitive architecture, human movement, and durable habit formation.',
      overviewMarkdown:
        'An evidence-first curriculum uniting cognitive science, biomechanics, and behavioral neuroscience to support clear attention, resilient energy, and lifelong mental agility.',
    },
    {
      id: 'law_politics',
      name: 'Law & Politics',
      icon: '⚖️',
      accentColor: '#f59e0b',
      description: 'Constitutional structures, deliberative democracy, jurisprudence, and political economy.',
      overviewMarkdown:
        'Examines how institutions distribute power, resolve disputes, protect rights, and coordinate collective decisions across communities and nations.',
    },
    {
      id: 'history_culture',
      name: 'History & Culture',
      icon: '🏺',
      accentColor: '#ec4899',
      description: 'Civilizations, intellectual history, cultural evolution, and media semiotics.',
      overviewMarkdown:
        'Traces how material conditions, symbolic traditions, and technologies of communication shape institutions, worldviews, and collective memory.',
    },
    {
      id: 'design_craft',
      name: 'Design & Craft',
      icon: '📐',
      accentColor: '#06b6d4',
      description: 'Architecture, visual systems, typographic grids, and persuasive rhetoric.',
      overviewMarkdown:
        'Explores how spatial proportion, visual clarity, and written structure translate complex human intentions into calm, enduring artifacts.',
    },
  ];

  const items: LearningArticle[] = [
    // ================= PHILOSOPHY =================
    {
      id: 'learn_epistemology',
      disciplineId: 'philosophy',
      kind: 'course',
      title: 'Foundations of Epistemology',
      subtitle: 'Belief, Justification, Calibration & Scientific Inquiry',
      icon: '🧭',
      author: 'Folio Academy Editorial',
      updatedAt: hoursAgo(18),
      tags: ['epistemology', 'rationality', 'evidence'],
      difficulty: 'Foundational',
      summary:
        'How do we distinguish reliable knowledge from plausible error? Explore foundationalism, coherentism, Bayesian updating, and fallibilism.',
      markdownContent: `# Foundations of Epistemology

Epistemology investigates the **architecture of knowledge**: what makes a belief justified, how evidence should shift confidence, and why disciplined doubt strengthens rather than weakens inquiry.

## Core Questions
- What separates *true opinion* from *justified knowledge*?
- How do we guard against motivated reasoning and survivorship bias?
- When should new anomalies overturn an established paradigm?

> **Key Principle:** Treat high-conviction claims as living hypotheses whose confidence scales with falsifiable predictions and independent replication.`,
      linkedIds: ['learn_logic', 'learn_cognitive_science', 'learn_jurisprudence', 'learn_stoicism'],
      lessons: [
        {
          id: 'les_epi_1',
          title: 'Justified Belief & The Gettier Problem',
          icon: '📜',
          estimatedMinutes: 12,
          summary: 'Why classical "Justified True Belief" required deeper epistemic safeguards.',
          markdownContent: `## Lesson 1: Justified Belief & The Gettier Problem

For centuries, Plato's *Theaetetus* framed knowledge as **Justified True Belief (JTB)**. In 1963, Edmund Gettier demonstrated counterexamples where a belief is simultaneously true and plausibly justified—yet only by coincidence.

### Epistemic Remedies
1. **Reliabilism:** Knowledge must be produced by a cognitive or experimental process that reliably tracks truth across counterfactual cases.
2. **Virtue Epistemology:** Truth must be reached *because* of intellectual competence, not epistemic luck.
3. **No-False-Lemmas:** A justification chain cannot rely on hidden false premises.

### Practice Exercise
Take one claim you hold strongly today. Write down the *exact chain of premises* supporting it, and ask: *"If one link proved false, would my conclusion still stand?"*`,
        },
        {
          id: 'les_epi_2',
          title: 'Bayesian Calibration & Updating',
          icon: '📊',
          estimatedMinutes: 15,
          summary: 'Replacing binary certainty with calibrated probabilities and likelihood ratios.',
          markdownContent: `## Lesson 2: Bayesian Calibration & Updating

Rather than sorting every claim into *True* or *False*, calibrated thinkers track **degrees of belief** updated proportionally to diagnostic evidence:

\`P(H | E) = P(E | H) * P(H) / P(E)\`

### Three Rules of Clean Updating
- **Base Rates Matter:** Extraordinary claims require likelihood ratios strong enough to overcome low priors.
- **Seek Cruxes:** Ask *"What observation would actually change my mind?"* before debating.
- **Avoid Double Counting:** Separate independent lines of evidence from repeated citations of the same primary study.`,
        },
        {
          id: 'les_epi_3',
          title: 'Fallibilism & Steelmanning',
          icon: '🛡️',
          estimatedMinutes: 10,
          summary: 'Holding strong working models lightly while stress-testing the best counter-arguments.',
          markdownContent: `## Lesson 3: Fallibilism & Steelmanning

Karl Popper and Charles Sanders Peirce emphasized **fallibilism**: we can act decisively on our best tested models while staying permanently open to refutation.

### The Steelman Protocol
Before rejecting an opposing thesis, reconstruct its **strongest, clearest version**—one its own advocates would endorse. Only after confronting the steelman does disagreement produce real insight.`,
        },
      ],
    },
    {
      id: 'learn_ethics',
      disciplineId: 'philosophy',
      kind: 'course',
      title: 'Applied Ethics & Moral Trade-offs',
      subtitle: 'Consequentialism, Deontology & Virtue in Real Systems',
      icon: '⚖️',
      author: 'Folio Academy Editorial',
      updatedAt: hoursAgo(40),
      tags: ['ethics', 'virtue', 'decision-making'],
      difficulty: 'Intermediate',
      summary:
        'A practical comparison of ethical frameworks applied to technology design, public policy, and everyday responsibility.',
      markdownContent: `# Applied Ethics & Moral Trade-offs

Moral philosophy becomes sharpest when values collide: efficiency versus fairness, individual autonomy versus collective safety, short-term relief versus long-term resilience.

## Three Classical Lenses
- **Virtue Ethics (Aristotle):** What character traits and habits foster human flourishing (*eudaimonia*)?
- **Deontology (Kant):** Which duties and rights are inviolable regardless of aggregate utility?
- **Consequentialism (Mill / Parfit):** Which actions produce the best expected outcomes for all affected beings?`,
      linkedIds: ['learn_civic_systems', 'learn_stoicism', 'learn_governance'],
      lessons: [
        {
          id: 'les_eth_1',
          title: 'Rights, Utility & Moral Side-Constraints',
          icon: '🧭',
          estimatedMinutes: 14,
          summary: 'Navigating tensions between aggregate outcomes and inviolable dignity.',
          markdownContent: `## Lesson 1: Rights, Utility & Moral Side-Constraints

Pure utilitarianism excels at resource allocation under scarcity, while deontological **side-constraints** protect minorities from being instrumentalized for majorities. Mature institutional design pairs outcome measurement with non-negotiable rights boundaries.`,
        },
        {
          id: 'les_eth_2',
          title: 'Ethics of Local-First & Digital Tools',
          icon: '💻',
          estimatedMinutes: 12,
          summary: 'Attention sovereignty, data ownership, and humane software architecture.',
          markdownContent: `## Lesson 2: Ethics of Local-First & Digital Tools

Software is never morally neutral—defaults steer attention and agency. Designing **local-first, exportable, calm tools** treats the user's memory and focus as sovereign rather than extractable inventory.`,
        },
      ],
    },
    {
      id: 'learn_stoicism',
      disciplineId: 'philosophy',
      kind: 'wiki',
      title: 'Stoicism & Cognitive Resilience',
      subtitle: 'Dichotomy of Control, Premeditatio Malorum & Equanimity',
      icon: '🗿',
      author: 'Folio Academy Wiki',
      updatedAt: hoursAgo(26),
      tags: ['stoicism', 'resilience', 'philosophy'],
      difficulty: 'Foundational',
      summary:
        'Wiki reference on Hellenistic Stoic practices and their direct bridge to modern Cognitive Behavioral Therapy (CBT).',
      markdownContent: `# Stoicism & Cognitive Resilience

Founded by Zeno of Citium and practiced by Epictetus, Seneca, and Marcus Aurelius, **Stoicism** frames philosophy as an art of living grounded in reason and emotional clarity.

## Core Instruments
1. **Dichotomy of Control:** Separate *prohairesis* (judgments, intentions, actions) from externals (reputation, weather, market swings).
2. **Cognitive Distancing:** *"People are disturbed not by things, but by the principles and notions they form concerning things."* — Epictetus.
3. **Negative Visualization (*Premeditatio Malorum*):** Calmly rehearsing setbacks strips surprise of panic and deepens gratitude for present stability.

## Bridge to Modern Psychology
Albert Ellis and Aaron Beck explicitly drew upon Stoic cognitive appraisal when developing **REBT** and **CBT** in the mid-20th century.`,
      linkedIds: ['learn_epistemology', 'learn_ethics', 'learn_cognitive_science', 'learn_habits'],
    },
    {
      id: 'learn_metaphysics',
      disciplineId: 'philosophy',
      kind: 'wiki',
      title: 'Metaphysics & First Principles',
      subtitle: 'Causation, Emergence, Identity & Ontology',
      icon: '🌌',
      author: 'Folio Academy Wiki',
      updatedAt: hoursAgo(72),
      tags: ['metaphysics', 'emergence', 'ontology'],
      difficulty: 'Advanced',
      summary:
        'Examining persistence of identity over time, reductionism vs. emergence, and the ontological assumptions beneath scientific models.',
      markdownContent: `# Metaphysics & First Principles

Metaphysics studies the most general structure of reality: what kinds of entities exist, how parts compose wholes, and what binds cause to effect.

## Key Themes
- **Weak vs. Strong Emergence:** When macro-level patterns (temperature, flocks, economies) gain explanatory autonomy over micro-level particles.
- **Persistence & Identity:** The Ship of Theseus asks whether continuity rests in substrate, functional form, or causal history.
- **Modal Reasoning:** Distinguishing *necessity*, *possibility*, and *contingency* in scientific laws.`,
      linkedIds: ['learn_physics', 'learn_systems_theory', 'learn_epistemology'],
    },

    // ================= MATHS & SCIENCE =================
    {
      id: 'learn_logic',
      disciplineId: 'maths_science',
      kind: 'course',
      title: 'Formal & Symbolic Logic',
      subtitle: 'Propositions, Quantifiers, Proof Strategies & Fallacies',
      icon: '🧩',
      author: 'Folio Academy Editorial',
      updatedAt: hoursAgo(12),
      tags: ['logic', 'mathematics', 'proofs'],
      difficulty: 'Foundational',
      summary:
        'Master truth tables, predicate quantifiers, proof by contradiction, and structural fallacy detection.',
      markdownContent: `# Formal & Symbolic Logic

Logic strips arguments down to their structural skeleton so validity can be verified independently of rhetoric or intuition.

## Curriculum Scope
- Propositional connectives (\`∧, ∨, ¬, →, ↔\`) and De Morgan's Laws
- First-order quantifiers (\`∀, ∃\`) and scope ambiguity
- Soundness vs. validity, contrapositives, and mathematical induction`,
      linkedIds: ['learn_epistemology', 'learn_systems_theory', 'learn_jurisprudence'],
      lessons: [
        {
          id: 'les_log_1',
          title: 'Propositional Calculus & Contrapositives',
          icon: '⚡',
          estimatedMinutes: 14,
          summary: 'Why P → Q is logically identical to ¬Q → ¬P, and why conversing them fails.',
          markdownContent: `## Lesson 1: Propositional Calculus & Contrapositives

The conditional statement \`P → Q\` is false **only** when \`P\` is true and \`Q\` is false. Its **contrapositive** (\`¬Q → ¬P\`) carries the exact same truth table, whereas the converse (\`Q → P\`) and inverse (\`¬P → ¬Q\`) do not.

### Classic Error: Affirming the Consequent
*"If it rained, the street is wet. The street is wet; therefore it rained."* (Invalid — a sprinkler or burst pipe also wets the street.)`,
        },
        {
          id: 'les_log_2',
          title: 'Predicates, Quantifiers & Counterexamples',
          icon: '🔍',
          estimatedMinutes: 16,
          summary: 'Using ∀ and ∃ cleanly and proving universal claims false with a single counterexample.',
          markdownContent: `## Lesson 2: Predicates, Quantifiers & Counterexamples

Order of quantifiers radically alters meaning:
- \`∀x ∃y Loves(x, y)\` ("Everyone loves someone")
- \`∃y ∀x Loves(x, y)\` ("There is one person whom everyone loves")

Negating a universal claim (\`¬∀x P(x)\`) yields an existential claim (\`∃x ¬P(x)\`) — which is why a single verified counterexample refutes a universal law.`,
        },
      ],
    },
    {
      id: 'learn_physics',
      disciplineId: 'maths_science',
      kind: 'wiki',
      title: 'Thermodynamics & Information Physics',
      subtitle: 'Entropy, Free Energy, Landauer’s Principle & Conservation',
      icon: '⚛️',
      author: 'Folio Academy Wiki',
      updatedAt: hoursAgo(50),
      tags: ['physics', 'entropy', 'information'],
      difficulty: 'Intermediate',
      summary:
        'How conservation laws, statistical entropy, and information theory unify physical and computational limits.',
      markdownContent: `# Thermodynamics & Information Physics

Thermodynamics began with steam engines and evolved into one of the most universal frameworks in physics, linking heat, statistical microstates, and computation.

## Core Pillars
- **First Law:** Conservation of energy across transformations.
- **Second Law:** Isolated systems evolve toward higher-multiplicity macrostates (\`S = k_B ln Ω\`).
- **Landauer's Principle:** Erasing one bit of information dissipates at least \`k_B T ln 2\` of heat, revealing that *information is physical*.`,
      linkedIds: ['learn_systems_theory', 'learn_metaphysics', 'learn_movement'],
    },
    {
      id: 'learn_systems_theory',
      disciplineId: 'maths_science',
      kind: 'course',
      title: 'Systems Theory & Feedback Loops',
      subtitle: 'Stocks, Flows, Delays, Leverage Points & Resilience',
      icon: '🔄',
      author: 'Folio Academy Editorial',
      updatedAt: hoursAgo(22),
      tags: ['systems', 'cybernetics', 'complexity'],
      difficulty: 'Intermediate',
      summary:
        'Understand reinforcing vs. balancing loops, non-linear phase transitions, and Donella Meadows’ high-leverage interventions.',
      markdownContent: `# Systems Theory & Feedback Loops

Complex systems rarely respond linearly to pushes. Understanding **stocks, flows, feedback loops, and delays** explains why well-intentioned interventions sometimes backfire—and where small structural changes create outsized leverage.`,
      linkedIds: ['learn_logic', 'learn_physics', 'learn_governance', 'learn_habits'],
      lessons: [
        {
          id: 'les_sys_1',
          title: 'Stocks, Flows & Information Delays',
          icon: '🌊',
          estimatedMinutes: 13,
          summary: 'Why delays inside balancing loops trigger oscillation and overshoot.',
          markdownContent: `## Lesson 1: Stocks, Flows & Information Delays

A **stock** is the memory of a system's history (e.g., forest biomass, institutional trust, cash reserves). **Flows** alter stocks over time. Whenever feedback signals arrive with a lag, corrective actions overshoot the target—just like adjusting a slow hotel shower.`,
        },
        {
          id: 'les_sys_2',
          title: 'Leverage Points & Structural Design',
          icon: '🎯',
          estimatedMinutes: 15,
          summary: 'Moving from parameter tweaks to rules, goals, and governing paradigms.',
          markdownContent: `## Lesson 2: Leverage Points & Structural Design

Donella Meadows ranked interventions from lowest leverage (tweaking constants/subsidies) to highest leverage: **changing information flows, altering system rules, redefining system goals, and shifting underlying paradigms**.`,
        },
      ],
    },

    // ================= HEALTH & PSYCHOLOGY =================
    {
      id: 'learn_cognitive_science',
      disciplineId: 'health_psychology',
      kind: 'course',
      title: 'Cognitive Science & Attention',
      subtitle: 'Working Memory, Spaced Repetition & Dual-Process Cognition',
      icon: '🧠',
      author: 'Folio Academy Editorial',
      updatedAt: hoursAgo(9),
      tags: ['cognition', 'memory', 'attention'],
      difficulty: 'Foundational',
      summary:
        'Explore the architecture of working memory, active recall, cognitive load theory, and attention restoration.',
      markdownContent: `# Cognitive Science & Attention

Human working memory holds roughly **4 ± 1 chunks** simultaneously, while long-term associative memory is virtually boundless. Effective learning aligns study workflows with how the brain actually encodes and retrieves schemas.`,
      linkedIds: ['learn_epistemology', 'learn_habits', 'learn_stoicism'],
      lessons: [
        {
          id: 'les_cog_1',
          title: 'Working Memory & Cognitive Load',
          icon: '💡',
          estimatedMinutes: 11,
          summary: 'Minimizing extraneous load so attention stays locked on germane schema-building.',
          markdownContent: `## Lesson 1: Working Memory & Cognitive Load

Sweller's Cognitive Load Theory separates mental effort into **Intrinsic** (topic complexity), **Extraneous** (cluttered interfaces, multitasking), and **Germane** (integrating concepts into durable mental models). Calm, distraction-free environments directly increase learning bandwidth.`,
        },
        {
          id: 'les_cog_2',
          title: 'Active Recall & Spaced Intervals',
          icon: '⏳',
          estimatedMinutes: 14,
          summary: 'Why retrieval practice beats passive rereading by orders of magnitude.',
          markdownContent: `## Lesson 2: Active Recall & Spaced Intervals

Every effortful retrieval strengthens synaptic pathways and slows the Ebbinghaus forgetting curve. Testing yourself right before forgetting occurs—and summarizing ideas in your own words—outperforms highlighting and rereading across every age group.`,
        },
      ],
    },
    {
      id: 'learn_movement',
      disciplineId: 'health_psychology',
      kind: 'wiki',
      title: 'Movement, Sleep & Metabolic Health',
      subtitle: 'Zone 2 Aerobic Base, Strength, Circadian Anchors & Recovery',
      icon: '🏃',
      author: 'Folio Academy Wiki',
      updatedAt: hoursAgo(33),
      tags: ['health', 'sleep', 'biomechanics'],
      difficulty: 'Foundational',
      summary:
        'Synthesizing exercise physiology and circadian biology into sustainable daily health protocols.',
      markdownContent: `# Movement, Sleep & Metabolic Health

Cognitive performance and emotional regulation are inseparable from physiological energy systems.

## Four High-Return Foundations
1. **Circadian Anchoring:** Bright natural morning light within 30–60 minutes of waking stabilizes cortisol/melatonin phase timing.
2. **Aerobic Base (Zone 2):** Conversational-pace endurance expands mitochondrial density and cardiovascular efficiency.
3. **Resistance & Mobility:** Preserves lean mass, bone density, and joint range across decades.
4. **Sleep Architecture:** Deep slow-wave sleep drives physical repair; REM sleep consolidates emotional memory and creative association.`,
      linkedIds: ['learn_habits', 'learn_physics', 'learn_cognitive_science'],
    },
    {
      id: 'learn_habits',
      disciplineId: 'health_psychology',
      kind: 'course',
      title: 'Habit Architecture & Behavior Design',
      subtitle: 'Cues, Friction Engineering, Identity Loops & Compounding',
      icon: '🌱',
      author: 'Folio Academy Editorial',
      updatedAt: hoursAgo(16),
      tags: ['habits', 'psychology', 'behavior'],
      difficulty: 'Foundational',
      summary:
        'Design environments where desirable actions are the path of least resistance and unwanted loops naturally decay.',
      markdownContent: `# Habit Architecture & Behavior Design

Willpower fluctuates daily; **environmental friction** is constant. Lasting change comes from redesigning cues, shrinking activation energy, and tying routines to clear personal identity.`,
      linkedIds: ['learn_cognitive_science', 'learn_movement', 'learn_stoicism', 'learn_systems_theory'],
      lessons: [
        {
          id: 'les_hab_1',
          title: 'The Cue–Craving–Response–Reward Loop',
          icon: '🔁',
          estimatedMinutes: 10,
          summary: 'Auditing automatic triggers and redesigning environment friction.',
          markdownContent: `## Lesson 1: The Cue–Craving–Response–Reward Loop

Basal ganglia habit circuits fire automatically upon recognizing a **context cue**. To build a habit, lower friction by 20 seconds (leave the book open on the desk). To break a habit, raise friction by 20 seconds and remove the visible cue.`,
        },
        {
          id: 'les_hab_2',
          title: 'Minimum Viable Rituals & Never Miss Twice',
          icon: '✨',
          estimatedMinutes: 12,
          summary: 'Protecting continuity during chaotic weeks with two-minute floor versions.',
          markdownContent: `## Lesson 2: Minimum Viable Rituals & Never Miss Twice

Intensity creates breakthroughs; **continuity** builds identity. Define a 2-minute floor version of every keystone habit so high-stress days preserve the streak without burnout.`,
        },
      ],
    },

    // ================= LAW & POLITICS =================
    {
      id: 'learn_civic_systems',
      disciplineId: 'law_politics',
      kind: 'course',
      title: 'Civic Systems & Constitutional Design',
      subtitle: 'Separation of Powers, Voting Mechanisms & Institutional Trust',
      icon: '🏛️',
      author: 'Folio Academy Editorial',
      updatedAt: hoursAgo(29),
      tags: ['civics', 'constitution', 'voting'],
      difficulty: 'Intermediate',
      summary:
        'How constitutions balance decisive action with accountability, and how voting rules shape democratic representation.',
      markdownContent: `# Civic Systems & Constitutional Design

Constitutions are **long-horizon coordination protocols**. Rather than assuming virtuous leaders, durable civic systems align incentives, disperse veto power, and protect peaceful self-correction.`,
      linkedIds: ['learn_governance', 'learn_jurisprudence', 'learn_ethics'],
      lessons: [
        {
          id: 'les_civ_1',
          title: 'Checks, Balances & Institutional Vetoes',
          icon: '⚖️',
          estimatedMinutes: 14,
          summary: 'Designing resilient governance that resists capture without inducing paralysis.',
          markdownContent: `## Lesson 1: Checks, Balances & Institutional Vetoes

James Madison's *Federalist No. 51* framed separation of powers as structural engineering: *"Ambition must be made to counteract ambition."* Independent courts, transparent budgets, and free press operate as parallel error-correction channels.`,
        },
        {
          id: 'les_civ_2',
          title: 'Voting Systems & Social Choice Theory',
          icon: '🗳️',
          estimatedMinutes: 16,
          summary: 'Comparing plurality, ranked-choice, approval, and quadratic voting.',
          markdownContent: `## Lesson 2: Voting Systems & Social Choice Theory

Arrow's Impossibility Theorem proves no ranked voting rule satisfies every ideal axiom simultaneously—yet **Approval Voting**, **Ranked-Choice (IRV)**, and **Condorcet methods** dramatically reduce spoiler effects compared to first-past-the-post plurality.`,
        },
      ],
    },
    {
      id: 'learn_governance',
      disciplineId: 'law_politics',
      kind: 'wiki',
      title: 'Polycentric Governance & The Commons',
      subtitle: 'Elinor Ostrom’s 8 Design Principles for Self-Governing Communities',
      icon: '🌐',
      author: 'Folio Academy Wiki',
      updatedAt: hoursAgo(44),
      tags: ['governance', 'ostrom', 'commons'],
      difficulty: 'Intermediate',
      summary:
        'How communities sustainably manage shared resources and digital spaces without top-down monopoly or tragedy of the commons.',
      markdownContent: `# Polycentric Governance & The Commons

Nobel laureate **Elinor Ostrom** disproved the inevitability of the "Tragedy of the Commons" by documenting centuries-old communities that governed forests, fisheries, and irrigation systems sustainably.

## Ostrom's Core Principles
1. Clearly defined community and resource boundaries
2. Proportional equivalence between benefits and costs
3. Collective-choice arrangements (affected members help set rules)
4. Transparent monitoring & graduated sanctions
5. Fast, low-cost conflict resolution and nested local autonomy`,
      linkedIds: ['learn_civic_systems', 'learn_systems_theory', 'learn_ethics'],
    },
    {
      id: 'learn_jurisprudence',
      disciplineId: 'law_politics',
      kind: 'course',
      title: 'Jurisprudence & Legal Reasoning',
      subtitle: 'Precedent, Burden of Proof, Statutory Interpretation & Due Process',
      icon: '📜',
      author: 'Folio Academy Editorial',
      updatedAt: hoursAgo(36),
      tags: ['law', 'jurisprudence', 'reasoning'],
      difficulty: 'Intermediate',
      summary:
        'How courts reason by analogy, weigh burdens of proof, and interpret written texts across evolving contexts.',
      markdownContent: `# Jurisprudence & Legal Reasoning

Law bridges abstract moral principles and concrete disputes. Legal reasoning blends **deductive logic**, **analogical precedent (*stare decisis*)**, and **procedural fairness**.`,
      linkedIds: ['learn_logic', 'learn_epistemology', 'learn_civic_systems'],
      lessons: [
        {
          id: 'les_jur_1',
          title: 'Precedent, Analogy & Ratio Decidendi',
          icon: '📚',
          estimatedMinutes: 13,
          summary: 'Distinguishing binding legal holdings from incidental commentary (obiter dicta).',
          markdownContent: `## Lesson 1: Precedent, Analogy & Ratio Decidendi

Common-law reasoning isolates the *ratio decidendi*—the essential legal principle necessary to decide a prior case—and tests whether material facts in a new dispute warrant applying or distinguishing that rule.`,
        },
        {
          id: 'les_jur_2',
          title: 'Burdens of Proof & Procedural Fairness',
          icon: '🛡️',
          estimatedMinutes: 11,
          summary: 'Preponderance of evidence vs. clear & convincing vs. beyond reasonable doubt.',
          markdownContent: `## Lesson 2: Burdens of Proof & Procedural Fairness

Evidentiary thresholds explicitly encode **asymmetric error costs**: criminal trials demand *beyond a reasonable doubt* because convicting an innocent person carries far steeper moral cost than acquitting a guilty one.`,
        },
      ],
    },
    {
      id: 'learn_aesthetics',
      disciplineId: 'philosophy',
      kind: 'wiki',
      title: 'Aesthetics & Philosophy of Art',
      subtitle: 'Form, Taste, Proportion & Perceptual Meaning',
      icon: '🎨',
      author: 'Folio Academy Editorial',
      updatedAt: hoursAgo(22),
      tags: ['aesthetics', 'beauty', 'art', 'philosophy'],
      summary: 'Why certain forms, rhythms, and spaces evoke enduring resonance across cultures and centuries.',
      markdownContent: `# Aesthetics & Philosophy of Art

Aesthetics investigates sensory judgment, expressive form, and the bridge between perception and meaning—from Kantian disinterested pleasure to Japanese *wabi-sabi* and modernist functional clarity.`,
      linkedIds: ['learn_architecture', 'learn_visual_systems', 'learn_ethics', 'learn_media_semiotics'],
    },
    {
      id: 'learn_mathematics',
      disciplineId: 'maths_science',
      kind: 'course',
      title: 'Foundations of Mathematics',
      subtitle: 'Proof, Structure, Probability & Information',
      icon: '∑',
      author: 'Folio Academy Editorial',
      updatedAt: hoursAgo(18),
      tags: ['mathematics', 'probability', 'proof'],
      difficulty: 'Intermediate',
      summary: 'From set theory and linear spaces to Bayesian probability and mathematical modeling.',
      markdownContent: `# Foundations of Mathematics

Mathematics is the disciplined study of invariant structure—revealing shared patterns across geometry, uncertainty, computation, and physical law.`,
      linkedIds: ['learn_logic', 'learn_physics', 'learn_computer_science', 'learn_epistemology'],
      lessons: [
        {
          id: 'les_math_1',
          title: 'Structures, Sets & Proof Techniques',
          icon: '📐',
          estimatedMinutes: 15,
          summary: 'Direct proof, induction, contradiction, and structural isomorphism.',
          markdownContent: `## Lesson 1: Structures, Sets & Proof Techniques\n\nProof transforms intuition into verifiable necessity—showing *why* a pattern must hold across every instance of a structure.`,
        },
        {
          id: 'les_math_2',
          title: 'Probability Distributions & Expected Value',
          icon: '📊',
          estimatedMinutes: 14,
          summary: 'Reasoning rigorously under uncertainty, variance, and fat-tailed risk.',
          markdownContent: `## Lesson 2: Probability Distributions & Expected Value\n\nExpected value separates decision quality from single-run outcomes, while tail-risk awareness prevents ruinous bets.`,
        },
      ],
    },
    {
      id: 'learn_biology',
      disciplineId: 'maths_science',
      kind: 'wiki',
      title: 'Evolutionary & Systems Biology',
      subtitle: 'Adaptation, Homeostasis, Networks & Living Systems',
      icon: '🧬',
      author: 'Folio Academy Editorial',
      updatedAt: hoursAgo(26),
      tags: ['biology', 'evolution', 'homeostasis'],
      summary: 'How variation, selection, metabolic networks, and developmental constraints generate living complexity.',
      markdownContent: `# Evolutionary & Systems Biology

Living organisms maintain far-from-equilibrium order through nested feedback loops, genetic variation, ecological niches, and energetic efficiency.`,
      linkedIds: ['learn_systems_theory', 'learn_movement', 'learn_cognitive_science', 'learn_physics'],
    },
    {
      id: 'learn_computer_science',
      disciplineId: 'maths_science',
      kind: 'course',
      title: 'Computer Science & Computation',
      subtitle: 'Algorithms, Complexity, Distributed State & Local-First Systems',
      icon: '💻',
      author: 'Folio Academy Editorial',
      updatedAt: hoursAgo(14),
      tags: ['computer-science', 'algorithms', 'local-first'],
      difficulty: 'Intermediate',
      summary: 'Core abstractions of computation: data structures, algorithmic trade-offs, and resilient distributed state.',
      markdownContent: `# Computer Science & Computation

Computation formalizes how finite symbolic rules transform information—from asymptotic complexity and graph traversal to conflict-free replicated data types (CRDTs).`,
      linkedIds: ['learn_logic', 'learn_mathematics', 'learn_systems_theory', 'learn_visual_systems'],
      lessons: [
        {
          id: 'les_cs_1',
          title: 'Graphs, Trees & Algorithmic Complexity',
          icon: '🌐',
          estimatedMinutes: 15,
          summary: 'Representing relationships as graphs and measuring time/space scaling.',
          markdownContent: `## Lesson 1: Graphs, Trees & Algorithmic Complexity\n\nChoosing the right data structure often yields orders-of-magnitude gains over micro-optimizing a poor abstraction.`,
        },
        {
          id: 'les_cs_2',
          title: 'State Machines & Local-First Durability',
          icon: '💾',
          estimatedMinutes: 13,
          summary: 'Deterministic state transitions, undo stacks, and offline-first storage.',
          markdownContent: `## Lesson 2: State Machines & Local-First Durability\n\nPure, deterministic state reducers unlock reliable undo/redo, offline snapshots, and predictable synchronization.`,
        },
      ],
    },
    {
      id: 'learn_mental_models',
      disciplineId: 'health_psychology',
      kind: 'wiki',
      title: 'Mental Models & Decision Hygiene',
      subtitle: 'Inversion, Second-Order Thinking & Cognitive Biases',
      icon: '🧭',
      author: 'Folio Academy Editorial',
      updatedAt: hoursAgo(20),
      tags: ['mental-models', 'psychology', 'decisions'],
      summary: 'A cross-disciplinary lattice of practical thinking tools to counter bias and clarify trade-offs.',
      markdownContent: `# Mental Models & Decision Hygiene

A **latticework of mental models** prevents over-reliance on a single lens. Combine inversion, base-rate anchors, margin of safety, and pre-mortems before high-stakes commitments.`,
      linkedIds: ['learn_cognitive_science', 'learn_epistemology', 'learn_systems_theory', 'learn_political_economy'],
    },
    {
      id: 'learn_deliberative_democracy',
      disciplineId: 'law_politics',
      kind: 'course',
      title: 'Deliberative Democracy & Collective Choice',
      subtitle: 'Citizens Assemblies, Quorum Design, Voting Rules & Public Reason',
      icon: '🗳️',
      author: 'Folio Academy Editorial',
      updatedAt: hoursAgo(10),
      tags: ['democracy', 'deliberation', 'governance', 'polls'],
      difficulty: 'Foundational',
      summary: 'How structured public debate, transparent voting thresholds, and minority protections produce legitimate shared decisions.',
      markdownContent: `# Deliberative Democracy & Collective Choice

Democracy is richer than raw vote counting: **deliberative legitimacy** emerges when affected citizens exchange reasons in public, test counter-arguments, and decide under clear quorum rules.`,
      linkedIds: ['learn_civic_systems', 'learn_polycentric', 'learn_ethics', 'learn_writing_rhetoric'],
      lessons: [
        {
          id: 'les_dem_1',
          title: 'Public Reason, Steelmanning & Quorum Design',
          icon: '🏛️',
          estimatedMinutes: 12,
          summary: 'Structuring proposals with explicit For/Against arguments and clear participation thresholds.',
          markdownContent: `## Lesson 1: Public Reason, Steelmanning & Quorum Design\n\nWell-designed deliberative channels separate *proposal framing*, *evidence-backed arguments*, and *quorum-verified polls* so loud minorities cannot hijack consensus.`,
        },
        {
          id: 'les_dem_2',
          title: 'Voting Mechanisms & Arrow’s Trade-Offs',
          icon: '📊',
          estimatedMinutes: 14,
          summary: 'Plurality, ranked choice, approval voting, and quadratic signaling.',
          markdownContent: `## Lesson 2: Voting Mechanisms & Arrow’s Trade-Offs\n\nEvery aggregation rule reflects a normative trade-off—approval and ranked ballots reduce spoiler dynamics compared to naive plurality.`,
        },
      ],
    },
    {
      id: 'learn_political_economy',
      disciplineId: 'law_politics',
      kind: 'wiki',
      title: 'Political Economy & Public Goods',
      subtitle: 'Incentives, Commons, Institutions & Resource Coordination',
      icon: '🏦',
      author: 'Folio Academy Editorial',
      updatedAt: hoursAgo(29),
      tags: ['economics', 'public-goods', 'institutions'],
      summary: 'How property regimes, incentives, commons governance, and state capacity interact to shape prosperity.',
      markdownContent: `# Political Economy & Public Goods

Political economy studies how rules and incentives allocate scarce resources—especially **non-rivalrous public goods** such as open knowledge, clean infrastructure, and trustworthy institutions.`,
      linkedIds: ['learn_polycentric', 'learn_civic_systems', 'learn_civilizations', 'learn_systems_theory'],
    },
    {
      id: 'learn_civilizations',
      disciplineId: 'history_culture',
      kind: 'course',
      title: 'Comparative Civilizations',
      subtitle: 'Trade Networks, Urbanism, State Formation & Institutional Continuity',
      icon: '🏛️',
      author: 'Folio Academy Editorial',
      updatedAt: hoursAgo(32),
      tags: ['history', 'civilizations', 'culture'],
      difficulty: 'Foundational',
      summary: 'How geography, agriculture, writing systems, and maritime trade shaped enduring human civilizations.',
      markdownContent: `# Comparative Civilizations

Across Mesopotamia, the Mediterranean, South Asia, East Asia, and the Americas, societies solved recurring coordination challenges: food storage, record-keeping, law, and shared civic identity.`,
      linkedIds: ['learn_intellectual_history', 'learn_political_economy', 'learn_architecture', 'learn_civic_systems'],
      lessons: [
        {
          id: 'les_civ_1',
          title: 'Writing Systems, Ledgers & Early Cities',
          icon: '📜',
          estimatedMinutes: 13,
          summary: 'How accounting tablets evolved into literature, law codes, and archival memory.',
          markdownContent: `## Lesson 1: Writing Systems, Ledgers & Early Cities\n\nExternal memory transformed human coordination—turning fragile oral agreements into durable civic institutions.`,
        },
        {
          id: 'les_civ_2',
          title: 'Trade Corridors & Cultural Cross-Pollination',
          icon: '🧭',
          estimatedMinutes: 14,
          summary: 'Silk Roads, Indian Ocean monsoons, and the diffusion of mathematics and craft.',
          markdownContent: `## Lesson 2: Trade Corridors & Cultural Cross-Pollination\n\nCivilizational flourishing rarely occurs in isolation; crossroads of trade consistently catalyze breakthroughs in science, typography, and architecture.`,
        },
      ],
    },
    {
      id: 'learn_intellectual_history',
      disciplineId: 'history_culture',
      kind: 'wiki',
      title: 'Intellectual History & Paradigm Shifts',
      subtitle: 'From Classical Academies to Scientific Societies & Open Knowledge',
      icon: '📚',
      author: 'Folio Academy Editorial',
      updatedAt: hoursAgo(27),
      tags: ['intellectual-history', 'ideas', 'science'],
      summary: 'How ideas travel across eras—from ancient libraries and print workshops to modern collaborative wikis.',
      markdownContent: `# Intellectual History & Paradigm Shifts

Ideas live inside social ecosystems: scriptoria, printing presses, correspondence networks (*Republic of Letters*), and digital knowledge graphs each changed who could test and refine truth.`,
      linkedIds: ['learn_epistemology', 'learn_civilizations', 'learn_media_semiotics', 'learn_writing_rhetoric'],
    },
    {
      id: 'learn_media_semiotics',
      disciplineId: 'history_culture',
      kind: 'wiki',
      title: 'Media Ecology & Semiotics',
      subtitle: 'Signs, Symbols, Attention Environments & Meaning Making',
      icon: '📡',
      author: 'Folio Academy Editorial',
      updatedAt: hoursAgo(16),
      tags: ['media', 'semiotics', 'communication'],
      summary: 'How communication mediums shape thought patterns, cultural symbols, and collective attention.',
      markdownContent: `# Media Ecology & Semiotics

Every medium carries a structural bias—oral rhythm favors memory, print favors linear argument, and calm local-first hypertext favors deliberate synthesis over algorithmic outrage.`,
      linkedIds: ['learn_visual_systems', 'learn_writing_rhetoric', 'learn_deliberative_democracy', 'learn_aesthetics'],
    },
    {
      id: 'learn_architecture',
      disciplineId: 'design_craft',
      kind: 'course',
      title: 'Architecture & Spatial Order',
      subtitle: 'Light, Proportion, Material Honesty & Human Scale',
      icon: '🏗️',
      author: 'Folio Academy Editorial',
      updatedAt: hoursAgo(19),
      tags: ['architecture', 'space', 'craft'],
      difficulty: 'Foundational',
      summary: 'Principles of spatial composition, structural honesty, daylighting, and places that nurture calm focus.',
      markdownContent: `# Architecture & Spatial Order

Great spaces orchestrate **threshold, proportion, daylight, and material tactility**—serving human rituals quietly rather than competing for attention.`,
      linkedIds: ['learn_aesthetics', 'learn_visual_systems', 'learn_civilizations', 'learn_habits'],
      lessons: [
        {
          id: 'les_arch_1',
          title: 'Proportion, Threshold & Daylight',
          icon: '☀️',
          estimatedMinutes: 12,
          summary: 'How spatial transitions and natural light regulate mood and focus.',
          markdownContent: `## Lesson 1: Proportion, Threshold & Daylight\n\nThresholds prepare the mind for a change of mode—the same spatial principle behind progressive disclosure in calm software.`,
        },
        {
          id: 'les_arch_2',
          title: 'Pattern Languages & Civic Places',
          icon: '🏛️',
          estimatedMinutes: 14,
          summary: 'Christopher Alexander’s timeless patterns for livable rooms, courtyards, and public squares.',
          markdownContent: `## Lesson 2: Pattern Languages & Civic Places\n\nHealthy communities combine quiet private alcoves with welcoming public plazas where serendipitous conversation thrives.`,
        },
      ],
    },
    {
      id: 'learn_visual_systems',
      disciplineId: 'design_craft',
      kind: 'wiki',
      title: 'Visual Systems & Swiss Typography',
      subtitle: 'Grids, Hierarchy, Optical Contrast & Information Design',
      icon: '📐',
      author: 'Folio Academy Editorial',
      updatedAt: hoursAgo(12),
      tags: ['design', 'typography', 'grids', 'ui'],
      summary: 'How typographic scale, spatial rhythm, and restrained color hierarchy make complex tools effortless to scan.',
      markdownContent: `# Visual Systems & Swiss Typography

Clarity is an ethical act in interface design: disciplined grids, tabular numerals, calm surface luminance ramps, and unambiguous affordances respect human attention.`,
      linkedIds: ['learn_aesthetics', 'learn_architecture', 'learn_computer_science', 'learn_media_semiotics'],
    },
    {
      id: 'learn_writing_rhetoric',
      disciplineId: 'design_craft',
      kind: 'course',
      title: 'Writing, Argument & Rhetoric',
      subtitle: 'Clear Prose, Classical Structure, Editing & Persuasive Synthesis',
      icon: '✍️',
      author: 'Folio Academy Editorial',
      updatedAt: hoursAgo(11),
      tags: ['writing', 'rhetoric', 'clarity'],
      difficulty: 'Foundational',
      summary: 'Writing as an instrument of clear thought: structuring arguments, cutting clutter, and revising for precision.',
      markdownContent: `# Writing, Argument & Rhetoric

Clear writing exposes muddy thinking. Mastering narrative cadence, concrete examples, and charitable counter-arguments elevates both private notes and public deliberation.`,
      linkedIds: ['learn_logic', 'learn_epistemology', 'learn_deliberative_democracy', 'learn_intellectual_history'],
      lessons: [
        {
          id: 'les_wri_1',
          title: 'Architecture of a Clear Essay',
          icon: '📝',
          estimatedMinutes: 11,
          summary: 'Opening with a live question, building evidence in logical order, and earning the conclusion.',
          markdownContent: `## Lesson 1: Architecture of a Clear Essay\n\nEvery paragraph should advance one distinct claim backed by concrete evidence or a crisp example.`,
        },
        {
          id: 'les_wri_2',
          title: 'Revision, Rhythm & Steelmanning Counterpoints',
          icon: '✂️',
          estimatedMinutes: 12,
          summary: 'Trimming throat-clearing, sharpening verbs, and engaging the strongest opposing view.',
          markdownContent: `## Lesson 2: Revision, Rhythm & Steelmanning Counterpoints\n\nReaders trust writers who state the strongest counter-argument fairly before answering it.`,
        },
      ],
    },
  ];

  return {
    activeViewMode: 'library',
    activeDisciplineId: 'philosophy',
    activeItemId: 'learn_epistemology',
    activeLessonId: null,
    completedLessonIds: ['les_epi_1'],
    selectedSubjects: ['philosophy', 'design'],
    learnerMetrics: {
      age: null,
      depth: 'any',
      sessionLength: 'any',
      format: 'all',
      paceStyle: 'balanced',
      strictFilter: false,
      autofilledFromAge: false,
    },
    disciplines,
    items,
    proposals: [
      {
        id: 'prop_seed_1',
        proposalType: 'adapt_section',
        disciplineId: 'philosophy',
        targetItemId: 'learn_epistemology',
        targetTitle: 'Foundations of Epistemology — Add Empirical Replication Case Study',
        authorName: 'Aria Chen',
        bodyMarkdown:
          '## Proposed Expansion\n\nAdd a short worked case study under Lesson 2 illustrating how pre-registration and replication markets improve base-rate calibration in experimental psychology.',
        sources: [
          {
            id: 'src_seed_1',
            title: 'Estimating the reproducibility of psychological science (Open Science Collaboration)',
            reference: 'https://doi.org/10.1126/science.aac4716',
            note: 'Primary empirical benchmark on replication rates and effect sizes.',
          },
        ],
        status: 'Pending Review',
        createdAt: hoursAgo(6),
      },
    ],
    comments: {
      learn_epistemology: [
        {
          id: 'lcmt_seed_1',
          authorId: 'user_elena',
          content:
            'The distinction between **reliabilism** and **virtue epistemology** clicked for me when paired with the Bayesian Calibration lesson. Keeping a tiny prediction log in my Private OS made base-rate neglect super obvious.',
          createdAt: hoursAgo(5),
          reactions: [
            { emoji: '💡', userIds: ['user_aria', 'user_me'] },
            { emoji: '🔥', userIds: ['user_marcus'] },
          ],
          replies: [
            {
              id: 'lcmt_seed_2',
              authorId: 'user_aria',
              content:
                'Same! I created an inline `/table` calibration database right inside my Philosophy notes page with a formula for Brier scores.',
              createdAt: hoursAgo(3.5),
              reactions: [{ emoji: '✨', userIds: ['user_elena'] }],
              replies: [],
            },
          ],
        },
        {
          id: 'lcmt_seed_3',
          authorId: 'user_marcus',
          content:
            'Question for Lesson 1: How do externalist accounts respond to the clairvoyance / Norman counterexample without sneaking internalist coherence back in?',
          createdAt: hoursAgo(1.8),
          reactions: [{ emoji: '🤔', userIds: ['user_elena'] }],
          replies: [],
        },
      ],
      learn_logic: [
        {
          id: 'lcmt_seed_4',
          authorId: 'user_aria',
          content:
            'Truth-table proofs feel effortless once you write them side-by-side with natural deduction steps. Highly recommend checking the linked Systems Theory node in the 3D WikiGraph!',
          createdAt: hoursAgo(7),
          reactions: [{ emoji: '👍', userIds: ['user_me'] }],
          replies: [],
        },
      ],
    },
  };
}

export function createSeededFeedPosts(): FeedPost[] {
  return [
    {
      id: 'fpost_srv_atelier_1',
      authorType: 'server',
      authorId: 'srv_atelier',
      title: 'Matte Obsidian Luminance Study & Swiss Grid Specimen',
      caption:
        'Published our 6-step Matte Obsidian dark surface study (`#0B0B0D` rail → `#111113` canvas → `#151518` sidebar). Open **#proposals-and-debates** to vote on RFC-014 and review the Swiss grid typography specimens.',
      mediaUrl: GENERATED_ASSETS.typographyShowcase,
      mediaType: 'image',
      aspectRatio: '3:4',
      category: 'Design',
      tags: ['atelier', 'obsidian', 'typography', 'design'],
      createdAt: hoursAgo(1.5),
      likedBy: ['user_me', 'user_aria', 'user_elena'],
      bookmarkedBy: ['user_me'],
      comments: [
        {
          id: 'fcmt_1',
          authorId: 'user_elena',
          content: 'Zero halation during late-night reading sessions — huge win for the Academy wiki too.',
          createdAt: hoursAgo(1),
        },
      ],
    },
    {
      id: 'fpost_pin_brutalist',
      authorType: 'user',
      authorId: 'user_elena',
      title: 'Cast Concrete & Cedar Courtyard — Late Afternoon Light Study',
      caption:
        'Material honesty in quiet spatial thresholds: board-formed concrete framing warm western red cedar and a still reflection pool.',
      mediaUrl: GENERATED_ASSETS.pinBrutalistConcrete,
      mediaType: 'image',
      aspectRatio: '3:4',
      category: 'Architecture',
      tags: ['architecture', 'brutalism', 'light', 'courtyard'],
      createdAt: hoursAgo(2.2),
      likedBy: ['user_me', 'user_aria', 'user_marcus'],
      bookmarkedBy: ['user_me'],
      comments: [
        {
          id: 'fcmt_brut_1',
          authorId: 'user_marcus',
          content: 'That shadow angle across the concrete wall is pure cinema.',
          createdAt: hoursAgo(1.6),
        },
      ],
    },
    {
      id: 'fpost_pin_ceramics',
      authorType: 'user',
      authorId: 'user_aria',
      title: 'North-Light Stoneware & Unbleached Linen Still Life',
      caption:
        'Tactile study in matte glazes, quiet earth pigments, and handmade matcha bowls arranged by the north studio window.',
      mediaUrl: GENERATED_ASSETS.pinCeramicAtelier,
      mediaType: 'image',
      aspectRatio: '3:4',
      category: 'Aesthetics',
      tags: ['ceramics', 'wabi-sabi', 'aesthetics', 'craft'],
      createdAt: hoursAgo(3.1),
      likedBy: ['user_elena', 'user_me'],
      bookmarkedBy: [],
      comments: [],
    },
    {
      id: 'fpost_srv_creators_1',
      authorType: 'server',
      authorId: 'srv_creators',
      title: 'Coastal Pavilion 35mm Color Grade Breakdown',
      caption:
        'Our Friday showcase is live! Drop your 35mm stills, architectural lighting studies, or local-first motion loops in **#frames-and-reels**.',
      mediaUrl: GENERATED_ASSETS.coastalFilm,
      mediaType: 'image',
      aspectRatio: '16:9',
      category: 'Cinema',
      tags: ['cinema', 'showcase', 'colorgrade', 'community'],
      createdAt: hoursAgo(4),
      likedBy: ['user_marcus', 'user_me'],
      bookmarkedBy: [],
      comments: [],
    },
    {
      id: 'fpost_pin_desk',
      authorType: 'user',
      authorId: 'user_aria',
      title: 'Calm Local-First Reading & Writing Desk Setup',
      caption:
        'Walnut surface, brass task lamp, tactile notebook, and distraction-free Obsidian Dark mode.',
      mediaUrl: GENERATED_ASSETS.deskShowcase,
      mediaType: 'image',
      aspectRatio: '4:5',
      category: 'Workspace',
      tags: ['workspace', 'desk', 'minimalism', 'focus'],
      createdAt: hoursAgo(5.4),
      likedBy: ['user_me', 'user_elena'],
      bookmarkedBy: ['user_me'],
      comments: [],
    },
    {
      id: 'fpost_srv_atelier_2',
      authorType: 'server',
      authorId: 'srv_atelier',
      title: 'WikiGraph Orbital Motion Loop (Offline SVG GIF)',
      caption:
        'Cross-disciplinary links between **Epistemology**, **Formal Logic**, **Systems Theory**, and **Jurisprudence** rendered as an animated orbital loop.',
      mediaUrl: OFFLINE_GIF_PRESETS[2].url,
      mediaType: 'gif',
      aspectRatio: '16:9',
      category: 'GIFs',
      tags: ['wikigraph', 'gif', 'motion', 'knowledge'],
      createdAt: hoursAgo(6.5),
      likedBy: ['user_aria', 'user_elena'],
      bookmarkedBy: ['user_aria'],
      comments: [],
    },
    {
      id: 'fpost_pin_gif_grid',
      authorType: 'user',
      authorId: 'user_marcus',
      title: 'Swiss Grid Alignment Kinetic Loop',
      caption: 'Pulsing modular grid specimen exported directly as an offline vector loop.',
      mediaUrl: OFFLINE_GIF_PRESETS[4].url,
      mediaType: 'gif',
      aspectRatio: '16:9',
      category: 'GIFs',
      tags: ['grid', 'gif', 'design', 'typography'],
      createdAt: hoursAgo(7.2),
      likedBy: ['user_me'],
      bookmarkedBy: [],
      comments: [],
    },
    // ================= YOUTUBE-STYLE 16:9 VIDEOS =================
    {
      id: 'fvid_synth_modular',
      authorType: 'user',
      authorId: 'user_marcus',
      title: 'Patching Generative Ambient Tape Loops for Deep Work (Full Studio Session)',
      caption:
        'A 24-minute walkthrough of analog modular patching, reel-to-reel tape saturation, and oscilloscope tuning for calm focus audio.',
      mediaUrl: GENERATED_ASSETS.videoSynthModular,
      mediaType: 'video',
      aspectRatio: '16:9',
      duration: '24:18',
      views: 42800,
      category: 'Workspace',
      tags: ['video', 'synth', 'ambient', 'studio'],
      createdAt: hoursAgo(3),
      likedBy: ['user_me', 'user_aria', 'user_elena'],
      bookmarkedBy: ['user_me'],
      comments: [
        {
          id: 'fvcmt_1',
          authorId: 'user_aria',
          content: 'Running this loop in the background while building relational rollups. Incredible warm tone.',
          createdAt: hoursAgo(2),
        },
      ],
    },
    {
      id: 'fvid_coastal_film',
      authorType: 'server',
      authorId: 'srv_creators',
      title: 'Designing Quiet Architectural Spaces: Daylight, Thresholds & 35mm Grain',
      caption:
        'Filmed on location along the northern coast: how natural shadow geometry and timber acoustics shape creative sanctuaries.',
      mediaUrl: GENERATED_ASSETS.coastalFilm,
      mediaType: 'video',
      aspectRatio: '16:9',
      duration: '16:42',
      views: 19400,
      category: 'Cinema',
      tags: ['video', 'architecture', 'cinema', 'lighting'],
      createdAt: hoursAgo(9),
      likedBy: ['user_me', 'user_marcus'],
      bookmarkedBy: [],
      comments: [],
    },
    {
      id: 'fvid_obsidian_spec',
      authorType: 'server',
      authorId: 'srv_atelier',
      title: 'Engineering Matte Obsidian Dark Mode: Why #111113 Beats Pure Black',
      caption:
        'Deep dive into optical contrast ramps, desaturated semantic tints, and zero-halation typography for multi-hour editors.',
      mediaUrl: GENERATED_ASSETS.deskShowcase,
      mediaType: 'video',
      aspectRatio: '16:9',
      duration: '12:05',
      views: 31200,
      category: 'Design',
      tags: ['video', 'design', 'obsidian', 'typography'],
      createdAt: hoursAgo(14),
      likedBy: ['user_elena', 'user_aria'],
      bookmarkedBy: ['user_me'],
      comments: [],
    },
    {
      id: 'fvid_swiss_grids',
      authorType: 'user',
      authorId: 'user_elena',
      title: 'Swiss Typographic Systems & Spatial Knowledge Graphs Explained',
      caption:
        'Translating Josef Müller-Brockmann grid discipline into modern local-first workspaces and 3D WikiGraphs.',
      mediaUrl: GENERATED_ASSETS.typographyShowcase,
      mediaType: 'video',
      aspectRatio: '16:9',
      duration: '19:30',
      views: 27650,
      category: 'Design',
      tags: ['video', 'typography', 'wikigraph', 'design'],
      createdAt: hoursAgo(21),
      likedBy: ['user_me'],
      bookmarkedBy: [],
      comments: [],
    },
    // ================= TIKTOK / YOUTUBE SHORTS 9:16 VERTICAL CLIPS =================
    {
      id: 'fshort_tokyo_rain',
      authorType: 'user',
      authorId: 'user_marcus',
      title: 'Midnight Rain Reflections in Shinjuku Alley (35mm Vertical Reel)',
      caption:
        'Testing low-light halation on wet cobblestone after a summer downpour. Pure ambient rain + distant train hum.',
      mediaUrl: GENERATED_ASSETS.shortTokyoRain,
      mediaType: 'short',
      aspectRatio: '9:16',
      duration: '0:42',
      views: 128400,
      soundTrack: 'Original Sound · Nocturnal Rain Field Recording',
      category: 'Cinema',
      tags: ['short', 'tokyo', 'cinema', 'rain'],
      createdAt: hoursAgo(1.2),
      likedBy: ['user_me', 'user_aria', 'user_elena'],
      bookmarkedBy: ['user_me'],
      comments: [
        {
          id: 'fscmt_1',
          authorId: 'user_elena',
          content: 'The warm amber reflections on the wet stone are mesmerizing.',
          createdAt: hoursAgo(0.7),
        },
      ],
    },
    {
      id: 'fshort_kinetic_type',
      authorType: 'server',
      authorId: 'srv_atelier',
      title: '60-Second Swiss Poster Layout: Cobalt Ink & Modular Ruler',
      caption:
        'Watch how a 4-column baseline grid locks optical rhythm in under a minute — zero guesswork, pure proportion.',
      mediaUrl: GENERATED_ASSETS.shortKineticType,
      mediaType: 'short',
      aspectRatio: '9:16',
      duration: '0:58',
      views: 84900,
      soundTrack: 'Atelier Studio · Analog Tape Pulse 92 BPM',
      category: 'Design',
      tags: ['short', 'design', 'swiss', 'typography'],
      createdAt: hoursAgo(3.5),
      likedBy: ['user_aria', 'user_me'],
      bookmarkedBy: [],
      comments: [
        {
          id: 'fscmt_2',
          authorId: 'user_aria',
          content: 'Saved straight to my Private OS Design System page!',
          createdAt: hoursAgo(2.1),
        },
      ],
    },
    {
      id: 'fshort_courtyard_light',
      authorType: 'user',
      authorId: 'user_elena',
      title: 'Golden Hour Shadow Sweep Across Cast Concrete',
      caption:
        'Time-lapse of 45 minutes of afternoon light turning raw concrete into warm ochre geometry.',
      mediaUrl: GENERATED_ASSETS.pinBrutalistConcrete,
      mediaType: 'short',
      aspectRatio: '9:16',
      duration: '0:34',
      views: 63200,
      soundTrack: 'Quiet Spaces · Warm Rhodes Sketch',
      category: 'Architecture',
      tags: ['short', 'architecture', 'timelapse', 'light'],
      createdAt: hoursAgo(6),
      likedBy: ['user_marcus'],
      bookmarkedBy: [],
      comments: [],
    },
    {
      id: 'fshort_ceramic_pour',
      authorType: 'user',
      authorId: 'user_aria',
      title: 'Morning Matcha Ritual in Handmade Stoneware',
      caption:
        'Slow 30-second morning reset before opening the daily Journal and clearing deep-work tasks.',
      mediaUrl: GENERATED_ASSETS.pinCeramicAtelier,
      mediaType: 'short',
      aspectRatio: '9:16',
      duration: '0:29',
      views: 51700,
      soundTrack: 'Atelier Morning · Bamboo Whisk ASMR',
      category: 'Aesthetics',
      tags: ['short', 'ceramics', 'ritual', 'calm'],
      createdAt: hoursAgo(11),
      likedBy: ['user_me', 'user_elena'],
      bookmarkedBy: ['user_elena'],
      comments: [],
    },
  ];
}

export function createSeededStatuses(): StatusUpdate[] {
  return [
    {
      id: 'st_aria_1',
      authorType: 'user',
      authorId: 'user_aria',
      emoji: '🔬',
      text: 'Comparing IndexedDB snapshot export times across 1,200 blocks — down to 38ms cold export!',
      activityTag: 'Working on: Offline Export Engine',
      createdAt: hoursAgo(0.4),
      likedBy: ['user_me', 'user_elena'],
    },
    {
      id: 'st_srv_atelier',
      authorType: 'server',
      authorId: 'srv_atelier',
      emoji: '🗳️',
      text: 'RFC-014 voting closes Friday at 18:00 UTC. Jump into proposals-and-debates to cast your vote or attach a counter-proposal.',
      activityTag: 'Server Announcement · Atelier',
      createdAt: hoursAgo(1.8),
      likedBy: ['user_me', 'user_aria'],
    },
    {
      id: 'st_elena_1',
      authorType: 'user',
      authorId: 'user_elena',
      emoji: '📚',
      text: 'Mapping cross-references between Elinor Ostrom’s Commons principles and Feedback Loops in the new WikiGraph.',
      activityTag: 'Reading: Polycentric Governance',
      mediaUrl: GENERATED_ASSETS.deskShowcase,
      mediaType: 'image',
      createdAt: hoursAgo(3.2),
      likedBy: ['user_aria'],
    },
    {
      id: 'st_marcus_1',
      authorType: 'user',
      authorId: 'user_marcus',
      emoji: '🎬',
      text: 'Finalizing the warm tungsten LUT for the coastal library pavilion short film. Coffee #3.',
      activityTag: 'Editing: Quiet Spaces Cut v4',
      createdAt: hoursAgo(5.5),
      likedBy: ['user_me'],
    },
    {
      id: 'st_srv_creators',
      authorType: 'server',
      authorId: 'srv_creators',
      emoji: '✨',
      text: 'Creator Lounge now supports Server Account posts directly in the Social Feed — follow our tag #showcase!',
      activityTag: 'Server Update · Creator Lounge',
      createdAt: hoursAgo(9),
      likedBy: ['user_marcus', 'user_elena'],
    },
  ];
}

export function createDefaultAboutTrajectory(): AboutTrajectoryData {
  return {
    missionTitle: 'A Calm, Sovereign Operating System for Thinking, Learning & Community',
    missionBody:
      'Folio OS exists to unify private deep work, open structured knowledge, and human-scale communities inside one zero-bloat, local-first environment. Your notes, databases, learning progress, and community archives belong on your device—portable as plain Markdown and self-contained HTML snapshots.',
    manifestoPoints: [
      'Local-first ownership: everything runs instantaneously in the browser with zero mandatory cloud lock-in.',
      'Progressive disclosure: boot into a quiet private desk; reveal social spaces, voice theaters, and the Academy only when desired.',
      'Epistemic rigor: Democratic Chat voting, structured source-backed Curriculum Proposals, and cross-disciplinary WikiGraphs.',
      'Tactile restraint: Matte Obsidian and archival Light palettes engineered for hours of zero-glare reading.',
    ],
    milestones: [
      {
        id: 'ms_1',
        quarter: 'Phase 1 · Q1',
        title: 'Local-First Atomic Block & Relational Database Engine',
        status: 'Shipped',
        description:
          'Nested blocks, Formulas 2.0, two-way Relations, Rollups, Undo/Redo stack, and 1-click Single-File HTML / Markdown ZIP exports.',
      },
      {
        id: 'ms_2',
        quarter: 'Phase 2 · Q2',
        title: 'Dual-Mode Social Spaces, Voice Theater & Democratic Chat',
        status: 'Shipped',
        description:
          'Progressive-disclosure Space Rail, full-page Voice & Video Stage, Omegle-style Random Match, Bot Studio, and threaded Democratic Chat.',
      },
      {
        id: 'ms_3',
        quarter: 'Phase 3 · Q3',
        title: 'Official Learning Academy, WikiGraph & Notion Proposal Bridge',
        status: 'In Progress',
        description:
          'Discipline-grouped curriculum, interactive orbital WikiGraph constellation, Server Accounts in Feed/Statuses, and 50,000-character citation-backed proposals.',
      },
      {
        id: 'ms_4',
        quarter: 'Phase 4 · Q4',
        title: 'Encrypted Peer-to-Peer CRDT Sync & Community Curated Packs',
        status: 'Planned',
        description:
          'Optional end-to-end encrypted device sync, downloadable offline course bundles, and federated server mirrors.',
      },
    ],
    projects: [
      {
        id: 'proj_academy',
        name: 'Folio Open Academy',
        icon: '🎓',
        status: 'Active',
        summary: 'Peer-reviewed, citation-backed foundational courses across Philosophy, Science, Health, and Law.',
      },
      {
        id: 'proj_wikigraph',
        name: 'WikiGraph Constellation Engine',
        icon: '🌌',
        status: 'Active',
        summary: 'Spatial knowledge navigator exposing non-obvious conceptual bridges across disciplines.',
      },
      {
        id: 'proj_obsidian',
        name: 'Matte Obsidian Design Spec',
        icon: '🎨',
        status: 'Published',
        summary: 'Open 6-step low-glare dark luminance ramp and semantic tint system for long-form reading.',
      },
    ],
  };
}
