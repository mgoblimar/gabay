import type { SampleCards } from './makeVault.js'

/** Written for Gabay, like the notes they belong to. Every situation is made up.
    To be read by a nursing student before the demo. */
export const nursingBasicsCards: SampleCards = {
  'The Nursing Process': [
    {
      paragraph: 5, kind: 'situation',
      question: 'A patient who is awake and talking says, "I just don\'t feel right today." What should the nurse do first?',
      answer: 'Ask about the feeling and check the patient',
      wrongChoices: ['Write a goal for the patient to feel better', 'Tell the patient to rest and return later', 'Record that care was given'],
      rationale: 'Nothing has been assessed yet and there is no immediate threat to life, so assessment comes first.',
    },
    {
      paragraph: 2, kind: 'situation',
      question: 'A nurse is recording findings about a patient. Which one is subjective data?',
      answer: 'The patient says the pain is sharp',
      wrongChoices: ['The nurse sees a rash on the arm', 'The thermometer shows a raised temperature', 'The nurse counts the pulse'],
      rationale: 'Subjective data is what the patient tells you. The others are observed or measured.',
    },
    {
      paragraph: 3, kind: 'situation',
      question: 'A patient with pneumonia cannot cough up secretions. Which statement is a nursing diagnosis?',
      answer: 'Trouble clearing the airway',
      wrongChoices: ['Pneumonia', 'Lung infection', 'Bacterial disease'],
      rationale: "A nursing diagnosis describes the patient's response, which nurses can act on. The others name the disease.",
    },
    {
      paragraph: 4, kind: 'situation',
      question: 'The goal was for a patient to walk to the door by noon. At noon the patient could not. What should the nurse do next?',
      answer: 'Assess again and change the plan',
      wrongChoices: ['Repeat the same plan without checking', 'Mark the goal as met', 'Stop planning for this patient'],
      rationale: 'Evaluation showed the goal was not met, so the steps begin again with a new assessment.',
    },
  ],
  'Airway Breathing Circulation': [
    {
      paragraph: 3, kind: 'situation',
      question: 'Four patients call at the same time. Who should the nurse see first?',
      answer: 'A patient clutching their throat who suddenly cannot speak',
      wrongChoices: ['A patient asking for pain relief', 'A patient who wants help to the bathroom', 'A patient asking when they can go home'],
      rationale: 'Suddenly not being able to speak points to a blocked airway, and the airway comes first.',
    },
    {
      paragraph: 4, kind: 'situation',
      question: 'An adult is unresponsive, is not breathing normally and has no pulse. What do resuscitation guidelines start with?',
      answer: 'Chest compressions',
      wrongChoices: ['Asking about allergies', 'Taking the temperature', 'Placing the patient on their side to rest'],
      rationale: 'This is the exception to the usual ABC order. Follow the protocol you are taught.',
    },
    {
      paragraph: 2, kind: 'situation',
      question: 'A nurse has confirmed that a patient\'s airway is open. What should the nurse look at next?',
      answer: 'The rate and effort of breathing',
      wrongChoices: ["The patient's meal order", "The patient's family history", 'The date of the last visit'],
      rationale: 'After the airway comes breathing: its rate, its effort, and the color of the lips and skin.',
    },
    {
      paragraph: 2, kind: 'situation',
      question: 'Which finding is a sign of a circulation problem?',
      answer: 'A weak pulse with cool, pale skin',
      wrongChoices: ['Noisy breathing', 'Choking on food', 'Not being able to speak'],
      rationale: 'These show that blood may not be reaching the body well. The others are signs of an airway problem.',
    },
  ],
  "Maslow's Hierarchy in Care": [
    {
      paragraph: 4, kind: 'situation',
      question: 'After surgery, a patient is worried about missing work and has not passed urine. Which need should the nurse look at first?',
      answer: 'Not having passed urine',
      wrongChoices: ['The worry about work', 'Wanting to talk to a friend', 'Feeling unsure about returning to a sport'],
      rationale: 'Elimination is a physiological need, and lower needs are generally met first. The worry still matters.',
    },
    {
      paragraph: 3, kind: 'situation',
      question: 'A nurse clears a wet floor beside the bed so the patient will not fall. Which level of need is this?',
      answer: 'Safety',
      wrongChoices: ['Esteem', 'Love and belonging', 'Self-actualization'],
      rationale: 'Preventing falls belongs to safety, the level just above physiological needs.',
    },
    {
      paragraph: 5, kind: 'situation',
      question: 'A patient whose physical needs are met says they are thinking of hurting themselves. How should the nurse treat this?',
      answer: 'As a safety concern that needs action right away',
      wrongChoices: ['As an emotional need that can wait', 'As a matter for the next visit', 'As a normal part of recovery'],
      rationale: 'The hierarchy is a guide. A risk of self-harm is a safety concern and is never left for later.',
    },
    {
      paragraph: 2, kind: 'situation',
      question: 'Two needs are both physiological: one patient is short of breath, another is hungry. What helps the nurse rank them?',
      answer: 'Airway, breathing, circulation',
      wrongChoices: ['The order the patients arrived', 'The age of each patient', 'Whichever is quicker to finish'],
      rationale: 'When both needs are physiological, ABC ranks them, so the breathing problem comes first.',
    },
  ],
  'Vital Signs': [
    {
      paragraph: 4, kind: 'situation',
      question: 'The monitor shows a very low oxygen reading, but the patient is chatting and looks well. What should the nurse do first?',
      answer: 'Check the patient, then the sensor',
      wrongChoices: ['Turn the monitor off', 'Record the reading and move on', 'Wait an hour and look again'],
      rationale: 'When a reading does not match the patient, check the patient first, then measure again and check the equipment.',
    },
    {
      paragraph: 3, kind: 'situation',
      question: 'What is a good way to count respirations?',
      answer: 'Count while still appearing to take the pulse',
      wrongChoices: ['Tell the patient their breathing is being counted', 'Ask the patient to breathe slowly', "Ask the patient's visitor to count"],
      rationale: 'People tend to change how they breathe when they know it is being watched.',
    },
    {
      paragraph: 2, kind: 'situation',
      question: "A patient's blood pressure is inside the textbook range but far from their usual value. How should the nurse see this?",
      answer: 'As a possible warning sign',
      wrongChoices: ['As normal, because it is in range', 'As a reason to stop measuring', 'As a broken cuff, without checking'],
      rationale: "Compare each reading with the patient's own baseline, not only with the textbook range.",
    },
    {
      paragraph: 5, kind: 'situation',
      question: 'A nurse takes a set of vital signs. Which step of the nursing process is this?',
      answer: 'Assessment',
      wrongChoices: ['Diagnosis', 'Planning', 'Implementation'],
      rationale: 'Vital signs are objective data, which is collected during assessment.',
    },
  ],
  'Infection Control': [
    {
      paragraph: 3, kind: 'situation',
      question: 'A nurse has just cared for a patient with C. difficile. How should the nurse clean their hands?',
      answer: 'Wash with soap and water',
      wrongChoices: ['Use alcohol hand rub only', 'Put on new gloves without washing', 'Rinse quickly with water alone'],
      rationale: 'Alcohol does not kill the spores of C. difficile.',
    },
    {
      paragraph: 5, kind: 'situation',
      question: 'A nurse takes off gloves after a dressing change. What should the nurse do next?',
      answer: 'Clean their hands',
      wrongChoices: ['Touch the next patient, since gloves were worn', 'Put the same gloves back on', 'Write the notes first'],
      rationale: 'Hands can be contaminated while gloves are being removed, so gloves do not replace hand hygiene.',
    },
    {
      paragraph: 4, kind: 'situation',
      question: 'For which patients are standard precautions used?',
      answer: 'Every patient',
      wrongChoices: ['Only patients with a known infection', 'Only patients who had surgery', 'Only patients in a private room'],
      rationale: 'Standard precautions apply to every patient, whatever their diagnosis.',
    },
    {
      paragraph: 1, kind: 'situation',
      question: 'Why does breaking a single link in the chain of infection help?',
      answer: 'The germ needs every link to spread',
      wrongChoices: ['It cures the infected person', 'It makes the germ weaker', 'It removes the need for other precautions'],
      rationale: 'The chain runs from the germ to a person who can be infected. Without one link, the spread stops.',
    },
  ],
}
