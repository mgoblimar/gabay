import { nursingBasicsCards } from './nursing-basics-cards.js'
import { makeVault } from './makeVault.js'

/** Written for Gabay as general study content. Not taken from any course
    material. To be read by a nursing student before the demo. */
export const nursingBasics = makeVault(
  { id: 'sample-nursing', name: 'Nursing Basics (sample)', mode: 'nursing', examFormat: 'situational multiple choice' },
  'Gabay sample reading: Nursing Basics',
  [
    {
      title: 'The Nursing Process',
      summary:
        'The nursing process is a five-step way of giving care: assess, diagnose, plan, implement, evaluate. Many situational questions are really asking which step you are in.',
      priority: 3,
      paragraphs: [
        'The five steps are often remembered as ADPIE: Assessment, Diagnosis, Planning, Implementation and Evaluation. The steps repeat, because what you find in evaluation becomes the start of the next assessment.',
        'Assessment comes first. You collect subjective data, which is what the patient tells you, and objective data, which is what you observe or measure, such as [[Vital Signs]].',
        "A nursing diagnosis describes how the patient is responding to a health problem. It is different from a medical diagnosis, which names the disease. \"Pneumonia\" is a medical diagnosis. Trouble clearing the airway is the patient's response, and nurses can act on it.",
        'Planning sets goals you can measure, and implementation carries out the care. Evaluation asks whether the goal was met. If it was not, you assess again and change the plan.',
        'When a question asks what to do first and nothing in the situation has been assessed yet, assessment is often the answer. The exception is an immediate threat to life, where you act at once. See [[Airway Breathing Circulation]].',
      ],
      keyTerms: [
        { term: 'Subjective data', meaning: 'Information the patient reports, such as pain or nausea.' },
        { term: 'Objective data', meaning: 'Information you can observe or measure, such as a rash or a temperature.' },
        { term: 'Nursing diagnosis', meaning: "A statement about a patient's response to a health problem that nurses can address." },
      ],
    },
    {
      title: 'Airway Breathing Circulation',
      summary:
        'ABC is an order for deciding what needs attention first. A blocked airway usually comes before a breathing problem, and breathing before circulation.',
      priority: 3,
      paragraphs: [
        'Airway asks whether air can get in. Signs of a problem include choking, noisy breathing, or not being able to speak. With no open airway, the other steps cannot succeed.',
        'Breathing asks whether air is moving well enough. Look at the rate, the effort and the color of the lips and skin. Circulation asks whether blood is reaching the body. Look for bleeding, a weak pulse, or cool and pale skin.',
        'Use ABC to choose between patients as well as between actions. A patient who suddenly cannot speak and is clutching their throat is seen before a patient who is asking for pain relief.',
        'There is an important exception. When a person is unresponsive and has no normal breathing or pulse, resuscitation guidelines for adults start with chest compressions. Follow the protocol you are taught.',
        "ABC fits inside a wider way of ranking needs. Once the immediate threats are handled, [[Maslow's Hierarchy in Care]] helps with the rest.",
      ],
      keyTerms: [
        { term: 'Airway', meaning: 'The path air takes from the nose and mouth to the lungs.' },
        { term: 'Work of breathing', meaning: 'How hard a person has to try in order to breathe.' },
        { term: 'Perfusion', meaning: "Blood flow that reaches the body's tissues." },
      ],
    },
    {
      title: "Maslow's Hierarchy in Care",
      summary:
        "Maslow's hierarchy ranks human needs from physical survival up to personal growth. Nurses use it to decide which patient need to meet first.",
      priority: 2,
      paragraphs: [
        'The levels, from the bottom up, are physiological needs, safety, love and belonging, esteem, and self-actualization. In general, a lower need is met before a higher one.',
        'Physiological needs include oxygen, fluids, food, elimination, rest and warmth. When two choices are both physiological, [[Airway Breathing Circulation]] helps you rank them.',
        'Safety comes next. It includes preventing falls, preventing infection and helping the patient feel secure. [[Infection Control]] belongs to this level.',
        'For example, a patient is anxious about missing work and also has not passed urine since surgery. Both matter, but the physical need is looked at first.',
        'The hierarchy is a guide, not a rule that covers everything. Emotional needs still count, and a risk of self-harm is a safety concern that needs action right away.',
      ],
      keyTerms: [
        { term: 'Physiological need', meaning: 'Something the body needs to survive, such as oxygen or fluids.' },
        { term: 'Prioritization', meaning: 'Deciding which problem or patient needs attention first.' },
      ],
    },
    {
      title: 'Vital Signs',
      summary:
        'Vital signs are basic measurements of how the body is working. One reading is useful, but the change over time often tells you more.',
      priority: 3,
      paragraphs: [
        'The usual set is temperature, pulse, respiratory rate and blood pressure. Oxygen saturation is commonly taken with them, and pain is often assessed at the same time.',
        "Compare each reading with the patient's own baseline. A value inside the textbook range can still be a warning if it is far from what is normal for that person.",
        'Count respirations without announcing it. People tend to change how they breathe when they know it is being watched, so many nurses count while still appearing to take the pulse.',
        'If a reading does not match how the patient looks, check the patient first, then measure again and check the equipment. A loose sensor or a cuff of the wrong size can give a false value.',
        'Vital signs are objective data, so they belong to the assessment step of [[The Nursing Process]]. Report sudden changes according to the policy where you work.',
      ],
      keyTerms: [
        { term: 'Baseline', meaning: "A patient's own usual values, used for comparison." },
        { term: 'Trend', meaning: 'The direction a measurement moves over several readings.' },
        { term: 'Oxygen saturation', meaning: 'The percentage of hemoglobin that is carrying oxygen.' },
      ],
    },
    {
      title: 'Infection Control',
      summary:
        'Infection control breaks the chain that lets germs move from one person to another. Hand hygiene is the simplest and most important part of it.',
      priority: 2,
      paragraphs: [
        'An infection spreads through a chain: a germ, a place it lives, a way out, a way to travel, a way in, and a person who can be infected. Breaking any one link stops the spread.',
        'Hand hygiene breaks the travel link. Clean your hands before touching a patient, before a clean procedure, after a risk of contact with body fluids, after touching a patient, and after touching their surroundings.',
        'Alcohol hand rub suits most situations. Wash with soap and water when hands are visibly dirty, and after caring for a patient with C. difficile, because alcohol does not kill its spores.',
        'Standard precautions apply to every patient, whatever their diagnosis. Extra precautions are added for germs that spread by contact, by droplets or through the air.',
        "Gloves do not replace hand hygiene. Hands can be contaminated while gloves are being removed, so clean them again afterwards. Preventing infection is part of the safety level in [[Maslow's Hierarchy in Care]].",
      ],
      keyTerms: [
        { term: 'Chain of infection', meaning: 'The linked steps a germ needs in order to spread.' },
        { term: 'Standard precautions', meaning: 'Protective steps used with every patient, whatever their diagnosis.' },
        { term: 'Hand hygiene', meaning: 'Cleaning hands with alcohol rub or with soap and water.' },
      ],
    },
  ],
  nursingBasicsCards,
)
