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
        { id: 'frontal',    name: 'Frontal lobe', pos: [-0.295, 0.179, 0.328],
          note: 'Planning, decision-making and impulse control. Chronic substance use is linked to reduced frontal grey matter.' },
        { id: 'cerebellum', name: 'Cerebellum',   pos: [-0.285, -0.196, -0.181],
          note: 'Coordinates balance and movement. Long-term heavy alcohol use is a recognised cause of cerebellar degeneration (unsteady gait).' },
        { id: 'brainstem',  name: 'Brainstem',    pos: [-0.056, -0.289, -0.027],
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
        { id: 'trachea', name: 'Trachea', pos: [-0.011, 0.396, 0.12],
          note: 'Main airway, lined with cilia and mucus that trap particles and sweep them out.' },
        { id: 'bronchi', name: 'Main bronchi', pos: [0, -0.011, 0.048],
          note: 'Branch into ever-smaller airways. Chronic smoke exposure causes inflammation and mucus over-production (chronic bronchitis).' },
        { id: 'rlung',   name: 'Right lung', pos: [-0.219, -0.164, 0.156],
          note: 'Its alveoli exchange oxygen and CO₂. Smoke breaks down alveolar walls (emphysema), reducing gas exchange.' }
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
        { id: 'aorta', name: 'Aortic arch', pos: [0.022, 0.363, 0.101],
          note: 'Carries oxygenated blood from the left ventricle to the body. Smoking and high blood pressure speed plaque build-up in arteries like this.' },
        { id: 'lv',    name: 'Left ventricle', pos: [0.164, -0.241, 0.179],
          note: 'The strongest chamber; pumps blood to the whole body. Chronic heavy alcohol use can weaken and dilate it.' },
        { id: 'ra',    name: 'Right atrium', pos: [-0.24, 0.055, 0.19],
          note: 'Receives deoxygenated blood from the body. Binge drinking can trigger atrial arrhythmias ("holiday heart").' }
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
        { id: 'rlobe', name: 'Right lobe', pos: [0.255, -0.094, 0.281],
          note: 'The larger lobe. Hepatocytes here metabolise alcohol and many drugs; chronic overload causes fat build-up, inflammation and scarring.' },
        { id: 'llobe', name: 'Left lobe', pos: [0.152, 0.088, -0.245],
          note: 'The smaller lobe, sharing the same blood supply. In cirrhosis scar tissue spreads through every lobe.' },
        { id: 'gb',    name: 'Gallbladder', pos: [-0.074, -0.22, 0.151], view: 90,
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
        { id: 'cortex',  name: 'Renal cortex', pos: [-0.228, 0.13, -0.014],
          note: 'Outer layer containing the glomeruli, the blood filters. High blood pressure and some drugs damage these filters.' },
        { id: 'vessels', name: 'Renal artery & vein', pos: [0.247, 0.099, 0.032],
          note: 'Carry blood in and out. The kidneys receive roughly a fifth of cardiac output, so vascular damage affects them quickly.' },
        { id: 'ureter',  name: 'Ureter', pos: [0.048, -0.18, 0.056],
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
        { id: 'oeso', name: 'Oesophagus', pos: [0, 0.224, -0.08],
          note: 'Muscular tube from mouth to stomach. Alcohol and smoking raise the risk of reflux and oesophageal cancer.' },
        { id: 'body', name: 'Stomach body', pos: [0.077, -0.132, 0.092],
          note: 'Secretes acid and mucus. Alcohol and smoking weaken the mucous barrier, promoting gastritis and ulcers.' },
        { id: 'si',   name: 'Small intestine', pos: [-0.022, -0.331, 0.072],
          note: 'Where most nutrients are absorbed. Chronic alcohol use impairs absorption of nutrients such as B vitamins.' }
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
