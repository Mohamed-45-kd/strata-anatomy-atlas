// Ready-made AI lessons. They play with no internet and no API key, so the tutor can be tried anywhere.
// Same shape as the lessons /api/ask returns.
export const SAMPLES = [
  {
    question: 'How does blood flow through the heart?', level: 'school', lang: 'en', ok: true,
    title: 'One trip through the heart',
    intro: 'Follow a drop of blood as it passes through the four chambers, out to the lungs, and back out to the body.',
    steps: [
      { title: 'Blood comes home', text: 'Blood that has given its oxygen to the body returns through two big veins. The superior vena cava, shown here, brings it down from the head and arms into the right atrium.', depth: 3, region: 'Chest', view: 'front', closeup: 'heart', parts: [{ system: 'veins', name: 'Superior vena cava', side: 0 }, { system: 'heart', name: 'Right atrium', side: 0 }] },
      { title: 'The right pump', text: 'The right atrium squeezes the blood down into the right ventricle. The tricuspid valve between them shuts so the blood cannot slip back.', depth: 3, region: 'Chest', view: 'front', closeup: 'inside', parts: [{ system: 'heart', name: 'Right ventricle', side: 0 }, { system: 'heart', name: 'Septal leaflet of right atrioventricular valve', side: 0 }] },
      { title: 'Off to the lungs', text: 'The right ventricle pushes blood into the pulmonary trunk, which splits to reach both lungs. There the blood drops carbon dioxide and picks up oxygen.', depth: 3, region: 'Chest', view: 'front', closeup: 'chest', parts: [{ system: 'arteries', name: 'Pulmonary trunk', side: 0 }, { system: 'organs', name: 'Superior lobe of left lung', side: 0 }] },
      { title: 'The strongest chamber', text: 'Oxygen-rich blood returns to the left atrium and drops into the left ventricle. Its wall is the thickest in the heart, because it must push blood around the whole body.', depth: 3, region: 'Chest', view: 'front', closeup: 'inside', parts: [{ system: 'heart', name: 'Left atrium', side: 0 }, { system: 'heart', name: 'Left ventricle', side: 0 }] },
      { title: 'Out to the body', text: 'Each beat sends blood up into the aorta, the largest artery. It arches over the heart and carries blood to every organ. Watch the bands of colour travel out and back.', depth: 3, region: 'Whole body', view: 'front', closeup: 'blood', parts: [{ system: 'arteries', name: 'Aortic arch', side: 0 }] },
    ],
    quiz: [
      { system: 'heart', name: 'Left ventricle', side: 0, hint: 'The chamber with the thickest wall' },
      { system: 'heart', name: 'Right atrium', side: 0, hint: 'Where blood from the body arrives first' },
      { system: 'arteries', name: 'Aortic arch', side: 0, hint: 'The curve of the largest artery' },
      { system: 'veins', name: 'Superior vena cava', side: 0, hint: 'Brings blood down from the head and arms' },
    ],
    followups: ['Why does the heart make a lub-dub sound?', 'What happens in a heart attack?', 'How fast does a heart beat during exercise?'],
  },
  {
    question: 'Why do footballers hurt their knees?', level: 'school', lang: 'en', ok: true,
    title: 'Inside a footballer\'s knee',
    intro: 'The knee is a hinge that also has to twist and take big landings. See which parts hold it together, and which ones tear.',
    steps: [
      { title: 'Three bones meet', text: 'The thigh bone, the femur, rests on the shin bone, the tibia. The kneecap, or patella, slides in front. Bone alone would make a wobbly joint.', depth: 4, region: 'Knee', view: 'front', closeup: '', parts: [{ system: 'bones', name: 'Femur', side: 1 }, { system: 'bones', name: 'Tibia', side: 1 }, { system: 'bones', name: 'Patella', side: 1 }] },
      { title: 'The crossed ligaments', text: 'Inside the joint, two ligaments cross like an X. The anterior cruciate ligament stops the shin sliding forwards. A sudden twist or a bad landing is how footballers usually tear it.', depth: 4, region: 'Knee', view: 'front', closeup: 'knee', parts: [{ system: 'joints', name: 'Anterior cruciate ligament', side: 1 }, { system: 'joints', name: 'Posterior cruciate ligament', side: 1 }] },
      { title: 'Shock absorbers', text: 'The two menisci are C-shaped pads of cartilage. They cushion the bones and help them fit. Twisting on a bent knee can trap and tear one.', depth: 4, region: 'Knee', view: 'front', closeup: 'knee', parts: [{ system: 'joints', name: 'Medial meniscus', side: 1 }, { system: 'joints', name: 'Lateral meniscus', side: 1 }] },
      { title: 'Muscles protect the knee', text: 'The quadriceps at the front of the thigh and the hamstrings behind it steady the knee. Strong, warmed-up muscles take strain off the ligaments, which is why players train them.', depth: 1, region: 'Thigh', view: 'front', closeup: '', parts: [{ system: 'muscles', name: 'Rectus femoris muscle', side: 1 }, { system: 'muscles', name: 'Vastus medialis muscle', side: 1 }] },
    ],
    quiz: [
      { system: 'joints', name: 'Anterior cruciate ligament', side: 1, hint: 'The front ligament of the X' },
      { system: 'joints', name: 'Medial meniscus', side: 1, hint: 'The inner cushion' },
      { system: 'bones', name: 'Patella', side: 1, hint: 'The kneecap' },
      { system: 'muscles', name: 'Rectus femoris muscle', side: 1, hint: 'Straight down the front of the thigh' },
    ],
    followups: ['How long does an ACL injury take to heal?', 'What does a physiotherapist do after a knee injury?', 'Why do knees click?'],
  },
  {
    question: 'How do we breathe?', level: 'kids', lang: 'en', ok: true,
    title: 'Your breathing machine',
    intro: 'You take about 20,000 breaths a day without thinking. Here is how it works.',
    steps: [
      { title: 'The air pipe', text: 'Air goes in through your nose and mouth, then down the windpipe. Its real name is the trachea. Rings of cartilage keep it open, like a vacuum cleaner hose.', depth: 3, region: 'Chest', view: 'front', closeup: 'lungs', parts: [{ system: 'organs', name: 'Trachea', side: 0 }] },
      { title: 'Two big trees', text: 'The windpipe splits in two, one tube for each lung. Inside, the tubes keep splitting, like the branches of an upside-down tree.', depth: 3, region: 'Chest', view: 'front', closeup: 'lungs', parts: [{ system: 'organs', name: 'Left main bronchus', side: 0 }, { system: 'organs', name: 'Right main bronchus', side: 0 }] },
      { title: 'The muscle that does the work', text: 'Lungs cannot move by themselves. The diaphragm, a dome-shaped muscle under them, pulls down, and the ribs swing up and out. Air rushes in to fill the space. Watch the chest breathe.', depth: 3, region: 'Chest', view: 'front', closeup: 'chest', parts: [{ system: 'muscles', name: 'Diaphragm', side: 0 }, { system: 'bones', name: 'Fifth rib', side: 1 }] },
    ],
    quiz: [
      { system: 'organs', name: 'Trachea', side: 0, hint: 'The windpipe' },
      { system: 'muscles', name: 'Diaphragm', side: 0, hint: 'The dome-shaped breathing muscle' },
      { system: 'organs', name: 'Superior lobe of right lung', side: 0, hint: 'The top part of the right lung' },
    ],
    followups: ['Why do we yawn?', 'What does smoking do to the lungs?', 'How long can people hold their breath?'],
  },
  {
    question: 'Sidee buu wadnuhu u shaqeeyaa?', level: 'school', lang: 'so', ok: true,
    title: 'Sida wadnuhu u shaqeeyo',
    intro: 'Wadnuhu waa laba bamboo oo dhinac dhinac u yaal. Raac dhiigga marka uu dhex marayo afarta qol.',
    steps: [
      { title: 'Afarta qol', text: 'Wadnuhu wuxuu leeyahay afar qol. Labada sare waa qolalka qaata dhiigga, labada hoosena waa kuwa riixa. Fiiri wadnaha oo garaacaya.', depth: 3, region: 'Chest', view: 'front', closeup: 'heart', parts: [{ system: 'heart', name: 'Right atrium', side: 0 }, { system: 'heart', name: 'Left atrium', side: 0 }] },
      { title: 'Dhinaca midig: sambabada', text: 'Qolka hoose ee midig wuxuu dhiigga u diraa sambabada si uu ogsijiin u qaato.', depth: 3, region: 'Chest', view: 'front', closeup: 'inside', parts: [{ system: 'heart', name: 'Right ventricle', side: 0 }, { system: 'arteries', name: 'Pulmonary trunk', side: 0 }] },
      { title: 'Dhinaca bidix: jirka oo dhan', text: 'Qolka hoose ee bidix ayaa ugu derbiga adag. Wuxuu dhiigga ogsijiinta leh u riixaa jirka oo dhan isagoo sii maraya xididka weyn ee aorta.', depth: 3, region: 'Chest', view: 'front', closeup: 'inside', parts: [{ system: 'heart', name: 'Left ventricle', side: 0 }, { system: 'arteries', name: 'Aortic arch', side: 0 }] },
    ],
    quiz: [
      { system: 'heart', name: 'Left ventricle', side: 0, hint: 'Qolka derbiga ugu adag leh' },
      { system: 'arteries', name: 'Aortic arch', side: 0, hint: 'Xididka ugu weyn jirka' },
      { system: 'heart', name: 'Right atrium', side: 0, hint: 'Halka dhiigga jirka ka yimaada uu marka hore galo' },
    ],
    followups: ['Maxay wadnuhu u garaacaa?', 'Waa maxay dhiig-karku?', 'Sideen wadnaha u ilaalin karaa?'],
  },
];
