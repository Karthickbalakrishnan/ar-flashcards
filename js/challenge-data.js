/* ==========================================================================
   OrganoAR awareness content (pure data). © 2026 Karthick B. Educational use only.
   Every health statement here names its source. Have a doctor review changes.
   ========================================================================== */
window.ORGANOAR_AWARE = {
  // kind 'myth': answer true = fact, false = myth.   kind 'choice': options[0] is the best answer (shuffled on screen).
  questions: [
    { id: 'lungs', organ: 'LUNGS', kind: 'myth', answer: true,
      q: 'Smoking stops the tiny hairs in your airways from cleaning your lungs.',
      why: 'These hairs, called cilia, sweep out dust and germs. Smoke slows and damages them, which is one reason smokers cough.' },
    { id: 'heart', organ: 'HEART', kind: 'myth', answer: false,
      q: 'Smoking only harms the lungs.',
      why: 'Smoking also narrows blood vessels and raises the risk of a heart attack and stroke. After someone quits, that risk starts to fall.', src: 'CDC' },
    { id: 'brain', organ: 'BRAIN', kind: 'myth', answer: true,
      q: 'Nicotine can harm a young brain, because it is still growing.',
      why: 'The brain keeps developing until about age 25. Nicotine can harm the parts that control attention, learning and mood.', src: 'CDC' },
    { id: 'liver', organ: 'LIVER', kind: 'myth', answer: true,
      q: 'Early liver damage from alcohol can often heal if the person stops drinking.',
      why: 'At the first stage, fatty liver, the liver can usually recover. Later scarring is much harder to treat, so stopping early matters.', src: 'NHS' },
    { id: 'stomach', organ: 'STOMACH', kind: 'myth', answer: false,
      q: 'An alcoholic drink helps settle an upset stomach.',
      why: 'Alcohol irritates the stomach lining, so it can make things worse.' },
    { id: 'kidneys', organ: 'KIDNEYS', kind: 'myth', answer: false,
      q: 'Your kidneys are safe from smoking because smoke never reaches them.',
      why: 'Chemicals from smoke travel in the blood. They narrow blood vessels, so the kidneys get less blood and oxygen.', src: 'National Kidney Foundation' },
    { id: 'mouth', organ: 'MOUTH', kind: 'myth', answer: false,
      q: 'Chewing tobacco or gutka is safe because there is no smoke.',
      why: 'Smokeless tobacco and areca nut cause about one in three mouth cancers worldwide. They also damage the gums.', src: 'IARC, 2024' },
    { id: 'pancreas', organ: 'PANCREAS', kind: 'myth', answer: true,
      q: 'Heavy drinking can scar the organ that controls your blood sugar.',
      why: 'That organ is the pancreas. Alcohol is the most common cause of its lasting inflammation, chronic pancreatitis.', src: 'NHS' },
    { id: 'bladder', organ: 'BLADDER', kind: 'myth', answer: false,
      q: 'Smoking can’t affect the bladder.',
      why: 'Harmful chemicals from smoke end up in the urine, which sits in the bladder. Smoking is a known cause of bladder cancer.', src: 'CDC' },
    { id: 'eye', organ: 'EYE', kind: 'myth', answer: true,
      q: 'Smoking can lead to losing your sight.',
      why: 'Smoking is linked to cataracts and to damage of the macula, the spot that gives you sharp central sight.', src: 'CDC' },
    { id: 'vape', kind: 'myth', answer: false,
      q: 'Vapes only make harmless water vapour.',
      why: 'The cloud is an aerosol, not water vapour. It can carry nicotine, heavy metals and tiny particles deep into the lungs.', src: 'CDC' },
    { id: 'secondhand', kind: 'myth', answer: false,
      q: 'If I don’t smoke, other people’s smoke can’t hurt me.',
      why: 'Second-hand smoke kills more than 1.6 million non-smokers every year.', src: 'WHO' },
    { id: 'offer', kind: 'choice',
      q: 'A friend holds out a cigarette and says, “Just one. Don’t be boring.” What do you do?',
      options: ['Say “No thanks, not for me” and suggest something else', 'Take one so they stop asking', 'Take it and pretend to smoke'],
      why: 'A short, calm no is enough. You don’t owe anyone a reason, and a real friend will accept it.' },
    { id: 'pill', kind: 'choice',
      q: 'Someone at a party offers you a tablet “to relax”. They say it is only medicine. What do you do?',
      options: ['Refuse it and tell an adult you trust', 'Take half to be safe', 'Keep it for later'],
      why: 'You can’t tell what is in a tablet by looking at it. Medicine is only safe when it is given to you by a doctor or the adult caring for you.' },
    { id: 'unconscious', kind: 'choice',
      q: 'Someone has been drinking and won’t wake up. What do you do first?',
      options: ['Call the emergency number and stay with them', 'Let them sleep it off', 'Give them coffee'],
      why: 'This can be alcohol poisoning, and it is an emergency. Never leave them alone, and don’t give coffee. You won’t be wrong to call.', src: 'NHS' },
    { id: 'friend', kind: 'choice',
      q: 'You find out a friend is using drugs and can’t stop. What helps most?',
      options: ['Listen without blaming, and help them talk to an adult you both trust', 'Stop being their friend', 'Keep it secret, whatever happens'],
      why: 'Addiction is a health problem, not bad character. People recover with support, and you don’t have to carry it alone.' }
  ],

  facts: [
    { n: '38%', t: 'of student smokers in India, aged 13 to 15, first tried a cigarette before age 10.', src: 'Global Youth Tobacco Survey, India 2019', url: 'https://pib.gov.in/PressReleasePage.aspx?PRID=1744555' },
    { n: '7 million+', t: 'people are killed by tobacco every year.', src: 'WHO, 2026', url: 'https://www.who.int/news-room/fact-sheets/detail/tobacco' },
    { n: '3.2 million', t: 'deaths in 2019 were caused by alcohol (2.6 million) and drug use (0.6 million).', src: 'WHO, 2024', url: 'https://www.who.int/news/item/25-06-2024-over-3-million-annual-deaths-due-to-alcohol-and-drug-use-majority-among-men' },
    { n: '4 in 10', t: 'cancer cases are linked to causes we can prevent. Tobacco is the biggest.', src: 'WHO and IARC, 2026', url: 'https://www.iarc.who.int/wp-content/uploads/2026/02/pr375_E.pdf' },
    { n: '42%', t: 'fall in tobacco use among Indian students aged 13 to 15 between 2009 and 2019. Change is possible.', src: 'Global Youth Tobacco Survey, India 2019', url: 'https://pib.gov.in/PressReleasePage.aspx?PRID=1744555' }
  ],

  // Checked against Indian government and WHO India pages, December 2026.
  help: [
    { n: 'Emergency', tel: '112' },
    { n: 'Childline (under 18)', tel: '1098' },
    { n: 'Quit tobacco, free', tel: '1800112356', show: '1800-11-2356' },
    { n: 'Drug and alcohol help', tel: '14446' }
  ],

  models: [
    { t: 'Realistic Human Heart', by: 'neshallads', url: 'https://sketchfab.com/3d-models/realistic-human-heart-3f8072336ce94d18b3d0d055a1ece089', lic: 'CC BY 4.0' },
    { t: 'Kidney', by: 'lissiecowley', url: 'https://sketchfab.com/3d-models/kidney-3aef2741ea754fb486451292b87e159a', lic: 'CC BY-NC 4.0' },
    { t: 'Human liver and gallbladder', by: 'ElliotSS', url: 'https://sketchfab.com/3d-models/human-liver-and-gallbladder-6c4e9bd0d49f4828b804259330c0c6c4', lic: 'CC BY 4.0' },
    { t: 'Realistic Human Lungs', by: 'neshallads', url: 'https://sketchfab.com/3d-models/realistic-human-lungs-ce09f4099a68467880f46e61eb9a3531', lic: 'CC BY 4.0' },
    { t: 'Realistic Human Stomach', by: 'neshallads', url: 'https://sketchfab.com/3d-models/realistic-human-stomach-e0f1952de7204654ba469c3e887a029b', lic: 'CC BY-NC 4.0' },
    { t: 'Human Brain', by: '3DRT STUDIOS', url: 'https://sketchfab.com/3d-models/human-brain-7a27c17fd6c0488bb31ab093236a47fb', lic: 'CC BY 4.0' },
    { t: 'Pancreas, urinary bladder and eye', by: 'Human Reference Atlas (HuBMAP), shown opened and recoloured', url: 'https://hubmapconsortium.github.io/ccf/pages/ccf-3d-reference-library.html', lic: 'CC BY 4.0' },
    { t: 'Mouth and throat', by: 'BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International, shown opened and recoloured', url: 'https://dbarchive.biosciencedbc.jp/en/bodyparts3d/', lic: 'CC BY 4.0' }
  ],
  licenceUrl: { 'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/', 'CC BY-NC 4.0': 'https://creativecommons.org/licenses/by-nc/4.0/' }
};
