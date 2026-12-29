/* ==========================================================================
   OrganoAR — content & configuration (pure data, no app logic). © 2026 Karthick B. Educational use only.
   Edit this file to change organs, hotspots, flashcards or card→target mapping.

   hotspot.pos  = [x, y, z] in NORMALISED model units: (point - bbox centre) / largest
                  bbox side. They stay correct whatever scale the model is fitted at.
                  Use tools/hotspot-picker.html to read new coordinates by tapping a model.
   hotspot.view = optional yaw (deg) to turn to when this part is chosen, for parts that
                  cannot be seen from the organ's opening view (`yaw`).
   targetIndex  = index of the card image inside assets/targets/organs.mind. This is the ONLY
                  place the card→organ mapping lives. It must match the order the images were
                  compiled in: open tools/check-cards.html to see the picture stored at each index.
   ========================================================================== */
window.ORGANOAR = (function () {
  'use strict';

  const SUBSTANCES = [
    { id: 'Alcohol' },
    { id: 'Smoking' },
    { id: 'Narcotics' }
  ];

  const PHASES = {
    early: { label: 'Early',  range: '1–3 yrs' },
    mid:   { label: 'Mid',    range: '3–10 yrs' },
    late:  { label: 'Late',   range: '10–20+ yrs' }
  };

  const ORGANS = {
    BRAIN: {
      name: 'Brain', targetIndex: 5, model: './assets/models/brain.glb?v=2',
      yaw: 90,            // initial turn (deg) so the first view is the lateral view
      sizeShift: -0.08,   // schematic: atrophy (shrinks up to 8 % at max impact)
      primary: 'Alcohol',
      phases: {
        early: ['Dopamine receptor down-regulation', 'Mild cognitive fatigue', 'Reduced ability to feel pleasure (anhedonia)'],
        mid:   ['Cortical thinning and white-matter loss', 'Memory-consolidation deficits'],
        late:  ['Marked structural brain atrophy', 'Enlarged ventricles']
      },
      mechanisms: {
        Alcohol:   'Disrupts GABA/glutamate balance; long-term use is linked to frontal and cerebellar volume loss.',
        Smoking:   'Nicotine repeatedly stimulates dopamine reward pathways; vascular damage raises stroke risk.',
        Narcotics: 'Opioids and stimulants alter reward-circuit signalling, driving tolerance and craving.'
      },
      hotspots: [
        { id: 'frontal', name: 'Frontal lobe', pos: [-0.321, 0.158, 0.264],
          note: 'Planning, decision-making and impulse control. Chronic substance use is linked to reduced frontal grey matter.' },
        { id: 'parietal', name: 'Parietal lobe', pos: [-0.341, 0.197, -0.069],
          note: 'Handles touch and tells you where your body is in space.' },
        { id: 'occipital', name: 'Occipital lobe', pos: [-0.284, -0.018, -0.342],
          note: 'Turns signals from the eyes into what you see. Alcohol can blur vision and slow what you notice.' },
        { id: 'temporal', name: 'Temporal lobe', pos: [-0.353, -0.059, 0.067],
          note: 'Handles hearing and understanding speech, and helps form memories. Heavy drinking can harm memory.' },
        { id: 'cerebellum', name: 'Cerebellum', pos: [-0.283, -0.222, -0.241],
          note: 'Coordinates balance and movement. Long-term heavy alcohol use is a recognised cause of cerebellar degeneration (unsteady gait).' },
        { id: 'brainstem', name: 'Brainstem', pos: [-0.057, -0.347, -0.019],
          note: 'Controls breathing and heart rate. Alcohol and opioid overdoses are dangerous because they suppress these reflexes.' }
      ],
      cards: [
        { q: 'Which brain region handles planning, decision-making and impulse control?',
          a: 'The frontal lobe (especially the prefrontal cortex).' },
        { q: 'Which neurotransmitter system is central to reward and is down-regulated early in chronic substance use?',
          a: 'Dopamine (its receptors are down-regulated, dulling normal reward).' }
      ]
    },

    LUNGS: {
      name: 'Lungs', targetIndex: 3, model: './assets/models/lung.glb',
      yaw: 0, sizeShift: 0, primary: 'Smoking',
      phases: {
        early: ['Cilia paralysis', 'Chronic cough', 'Bronchial inflammation'],
        mid:   ['Alveolar wall breakdown', 'Reduced gas-exchange capacity'],
        late:  ['Established COPD', 'Irreversible tissue scarring']
      },
      mechanisms: {
        Alcohol:   'Impairs mucus clearance and lung immune defences, raising pneumonia risk.',
        Smoking:   'Tar and irritants paralyse cilia and inflame airways; the leading cause of COPD.',
        Narcotics: 'Opioids depress breathing; smoked or inhaled drugs add direct airway and alveolar injury.'
      },
      hotspots: [
        { id: 'larynx', name: 'Larynx (voice box)', pos: [0, 0.288, 0.097],
          note: 'Holds the vocal cords and guards the airway when you swallow. Smoking is a major cause of cancer here.' },
        { id: 'trachea', name: 'Trachea', pos: [-0.004, 0.111, 0.053],
          note: 'Main airway, lined with cilia and mucus that trap particles and sweep them out.' },
        { id: 'bronchi', name: 'Main bronchi', pos: [-0.026, -0.022, 0.045],
          note: 'Branch into ever-smaller airways. Chronic smoke exposure causes inflammation and mucus over-production (chronic bronchitis).' },
        { id: 'rlung', name: 'Right lung', pos: [-0.164, -0.082, 0.141],
          note: 'Its alveoli exchange oxygen and CO₂. Smoke breaks down alveolar walls (emphysema), reducing gas exchange.' },
        { id: 'lupper', name: 'Left upper lobe', pos: [0.156, -0.082, 0.143],
          note: 'The left lung has two lobes and the right has three. The left is smaller, which leaves room for the heart.' },
        { id: 'fissure', name: 'Oblique fissure', pos: [0.176, -0.323, 0.172],
          note: 'The deep fold between the upper and lower lobes. It lets them slide over each other as you breathe.' },
        { id: 'llower', name: 'Left lower lobe', pos: [0.17, -0.425, 0.149],
          note: 'Rests on the diaphragm, the muscle that pulls air into the lungs.' }
      ],
      cards: [
        { q: 'Where in the lungs does gas exchange take place?',
          a: 'In the alveoli: thin-walled air sacs surrounded by capillaries.' },
        { q: 'What do airway cilia do, and what does smoking do to them?',
          a: 'Cilia sweep mucus and trapped debris upward. Smoking paralyses and eventually destroys them.' }
      ]
    },

    HEART: {
      name: 'Heart', targetIndex: 0, model: './assets/models/heart.glb',
      yaw: 0, sizeShift: 0.08, primary: 'Smoking',   // schematic: dilation (+8 %)
      phases: {
        early: ['Vascular spasm', 'Raised resting heart rate', 'Spikes in blood pressure'],
        mid:   ['Atherosclerotic plaque build-up', 'Stiffening of the heart wall'],
        late:  ['Cardiomyopathy (weakened heart muscle)', 'Risk of congestive heart failure']
      },
      mechanisms: {
        Alcohol:   'Heavy use can weaken the heart muscle (alcoholic cardiomyopathy) and trigger arrhythmias.',
        Smoking:   'Nicotine and carbon monoxide raise heart rate and blood pressure and accelerate atherosclerosis.',
        Narcotics: 'Stimulants such as cocaine cause vasospasm, hypertension and arrhythmia; injecting drugs risks endocarditis.'
      },
      hotspots: [
        { id: 'svc', name: 'Superior vena cava', pos: [-0.145, 0.381, 0.087],
          note: 'Brings blood that is low in oxygen from the head and arms back to the right atrium.' },
        { id: 'aorta', name: 'Aortic arch', pos: [0, 0.337, 0.123],
          note: 'Carries oxygenated blood from the left ventricle to the body. Smoking and high blood pressure speed plaque build-up in arteries like this.' },
        { id: 'pulm', name: 'Pulmonary artery', pos: [0.062, 0.161, 0.215],
          note: 'Carries blood from the right ventricle to the lungs to pick up oxygen. Lung damage from smoking can raise the pressure here and strain the heart.' },
        { id: 'ra', name: 'Right atrium', pos: [-0.218, 0.075, 0.2],
          note: 'Receives deoxygenated blood from the body. Binge drinking can trigger atrial arrhythmias ("holiday heart").' },
        { id: 'la', name: 'Left atrium', pos: [0.144, 0.104, 0.158],
          note: 'Receives oxygen-rich blood from the lungs and passes it to the left ventricle.' },
        { id: 'coronary', name: 'Coronary artery', pos: [0.114, -0.036, 0.23],
          note: 'Feeds the heart muscle itself. Smoking helps fatty plaque narrow these arteries, and a blockage causes a heart attack.' },
        { id: 'rv', name: 'Right ventricle', pos: [-0.088, -0.108, 0.262],
          note: 'Pumps blood to the lungs through the pulmonary artery.' },
        { id: 'lv', name: 'Left ventricle', pos: [0.159, -0.167, 0.194],
          note: 'The strongest chamber; pumps blood to the whole body. Chronic heavy alcohol use can weaken and dilate it.' }
      ],
      cards: [
        { q: 'Which heart chamber pumps oxygenated blood out to the body?',
          a: 'The left ventricle.' },
        { q: 'Which large vessel carries blood out of the left ventricle to the body?',
          a: 'The aorta (via the aortic arch).' }
      ]
    },

    LIVER: {
      name: 'Liver', targetIndex: 2, model: './assets/models/liver.glb',
      yaw: 270,           // anterior view, to match the card
      sizeShift: -0.08,   // schematic: cirrhotic shrinkage
      primary: 'Alcohol',
      phases: {
        early: ['Hepatic steatosis (fatty liver)', 'Raised liver enzymes (AST/ALT)'],
        mid:   ['Chronic hepatitis (inflammation)', 'Fibrotic scar deposits'],
        late:  ['Nodular cirrhosis', 'Portal hypertension and liver failure']
      },
      mechanisms: {
        Alcohol:   'Metabolised in the liver; toxic by-products drive fat build-up, inflammation and scarring.',
        Smoking:   'Adds oxidative stress and speeds fibrosis in people who already have liver disease.',
        Narcotics: 'Many drugs are processed by the liver; injecting drugs also raises viral-hepatitis risk.'
      },
      hotspots: [
        { id: 'ivc', name: 'Inferior vena cava', pos: [-0.183, 0.356, 0.089],
          note: 'The large vein that carries blood from the lower body, and from the liver itself, back to the heart.' },
        { id: 'rlobe', name: 'Right lobe', pos: [0.271, -0.056, 0.207],
          note: 'The larger lobe. Hepatocytes here metabolise alcohol and many drugs; chronic overload causes fat build-up, inflammation and scarring.' },
        { id: 'falciform', name: 'Falciform ligament', pos: [0.168, -0.032, -0.102],
          note: 'A thin fold that attaches the liver to the front of the belly. On the surface it marks the line between the right and left lobes.' },
        { id: 'llobe', name: 'Left lobe', pos: [0.14, 0.088, -0.263],
          note: 'The smaller lobe, sharing the same blood supply. In cirrhosis scar tissue spreads through every lobe.' },
        { id: 'hartery', name: 'Hepatic artery', pos: [-0.098, -0.133, 0.041], view: 90,
          note: 'Brings oxygen-rich blood to the liver. Most of the liver’s blood arrives from the gut through another vessel, the portal vein, and alcohol comes with it.' },
        { id: 'gb', name: 'Gallbladder', pos: [-0.06, -0.25, 0.167], view: 90,
          note: 'Stores bile made by the liver for fat digestion. Liver disease can disrupt bile flow and cause jaundice.' }
      ],
      cards: [
        { q: 'What is the earliest, usually reversible, alcohol-related change in the liver?',
          a: 'Hepatic steatosis (fatty liver).' },
        { q: 'What happens to liver tissue in cirrhosis?',
          a: 'Normal tissue is replaced by scar tissue (fibrosis) and nodules, impairing function and blood flow.' }
      ]
    },

    KIDNEYS: {
      name: 'Kidney', targetIndex: 1, model: './assets/models/kidney.glb',
      yaw: 0, sizeShift: -0.08, primary: 'Alcohol',
      phases: {
        early: ['Fluctuating glomerular filtration rate', 'Dehydration strain'],
        mid:   ['Microvascular kidney damage', 'Proteinuria (protein leaking into urine)'],
        late:  ['Chronic kidney disease (CKD)', 'Accumulation of uraemic toxins']
      },
      mechanisms: {
        Alcohol:   'Dehydration and high blood pressure strain the kidneys’ filtration over time.',
        Smoking:   'Narrows renal blood vessels and is linked to faster decline in kidney function.',
        Narcotics: 'Some drugs injure the kidneys directly or through muscle breakdown (rhabdomyolysis).'
      },
      hotspots: [
        { id: 'adrenal', name: 'Adrenal gland', pos: [0.058, 0.357, 0.028],
          note: 'Sits on top of the kidney and makes hormones such as adrenaline. Nicotine triggers adrenaline, which makes the heart beat faster.' },
        { id: 'upper', name: 'Upper pole', pos: [-0.093, 0.298, 0.056],
          note: 'The top end of the kidney, just below the adrenal gland.' },
        { id: 'cortex', name: 'Renal cortex', pos: [-0.219, 0.06, 0.004],
          note: 'The outer layer, just under the thin capsule you see here. It holds the glomeruli, the tiny blood filters. High blood pressure and some drugs damage them.' },
        { id: 'hilum', name: 'Renal hilum', pos: [-0.006, 0.131, -0.019],
          note: 'The doorway of the kidney, where blood vessels and nerves enter and the ureter leaves.' },
        { id: 'vessels', name: 'Renal artery & vein', pos: [0.271, 0.087, 0.079],
          note: 'Carry blood in and out. The kidneys receive roughly a fifth of cardiac output, so vascular damage affects them quickly.' },
        { id: 'lower', name: 'Lower pole', pos: [-0.127, -0.127, 0.02],
          note: 'The bottom end of the kidney.' },
        { id: 'ureter', name: 'Ureter', pos: [0.036, -0.255, 0.073],
          note: 'Carries urine to the bladder. Dehydration concentrates urine and raises kidney-stone risk.' }
      ],
      cards: [
        { q: 'What is the functional filtering unit of the kidney?',
          a: 'The nephron (glomerulus plus tubule).' },
        { q: 'What does protein in the urine (proteinuria) suggest?',
          a: 'Damage to the glomerular filtration barrier.' }
      ]
    },

    STOMACH: {
      name: 'Stomach', targetIndex: 4, model: './assets/models/stomach.glb',
      yaw: 0, sizeShift: 0, primary: 'Alcohol',
      phases: {
        early: ['Erosion of the mucosal lining', 'Acid-reflux episodes'],
        mid:   ['Chronic peptic ulceration', 'Vitamin B12 malabsorption'],
        late:  ['Atrophic gastritis', 'Risk of gastrointestinal bleeding']
      },
      mechanisms: {
        Alcohol:   'Irritates the mucosal lining and increases acid, causing gastritis and bleeding risk.',
        Smoking:   'Reduces protective mucus and bicarbonate, raising ulcer risk and slowing healing.',
        Narcotics: 'Opioids slow gastric emptying and gut movement, causing nausea and reflux.'
      },
      hotspots: [
        { id: 'oeso', name: 'Oesophagus', pos: [0.002, 0.238, -0.078],
          note: 'Muscular tube from mouth to stomach. Alcohol and smoking raise the risk of reflux and oesophageal cancer.' },
        { id: 'fundus', name: 'Fundus', pos: [0.095, -0.063, 0.048],
          note: 'The rounded top of the stomach. It stores food and holds swallowed air.' },
        { id: 'body', name: 'Stomach body', pos: [0.074, -0.137, 0.094],
          note: 'Secretes acid and mucus. Alcohol and smoking weaken the mucous barrier, promoting gastritis and ulcers.' },
        { id: 'antrum', name: 'Antrum', pos: [-0.004, -0.159, 0.088],
          note: 'The lower part of the stomach. It grinds food and pushes it towards the small intestine.' },
        { id: 'duodenum', name: 'Duodenum', pos: [-0.089, -0.139, 0.055],
          note: 'The first part of the small intestine, where bile and pancreatic juice join the food. Smoking raises the risk of ulcers here.' },
        { id: 'si', name: 'Small intestine', pos: [-0.009, -0.297, 0.098],
          note: 'Where most nutrients are absorbed. Chronic alcohol use impairs absorption of nutrients such as B vitamins.' },
        { id: 'li', name: 'Large intestine', pos: [-0.126, -0.275, 0.062],
          note: 'Takes back water and turns what is left into stool. Smoking and alcohol both raise the risk of bowel cancer.' },
        { id: 'rectum', name: 'Rectum', pos: [-0.006, -0.445, 0.046],
          note: 'Holds stool until you go to the toilet.' }
      ],
      cards: [
        { q: 'What protects the stomach wall from its own acid?',
          a: 'A mucus layer (with bicarbonate) over the mucosal lining.' },
        { q: 'Absorption of which vitamin depends on intrinsic factor made in the stomach?',
          a: 'Vitamin B12.' }
      ]
    }
  };

  const LIST = Object.keys(ORGANS).map(function (k) {   // sorted by card index below
    const o = ORGANS[k];
    o.key = k;
    o.thumb = './assets/thumbs/' + k.toLowerCase() + '.webp';
    return o;
  }).sort(function (a, b) { return a.targetIndex - b.targetIndex; });

  return { SUBSTANCES: SUBSTANCES, PHASES: PHASES, ORGANS: ORGANS, LIST: LIST };
})();
