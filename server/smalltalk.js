// Getting to know people, in words: what you can say to them, and what they make of it. The rules are in friends.js.

// Seven kinds of things to say. $J is what they do for a living.
export const SAY = {
  nice: ['How are you holding up?', 'You look like you could use a break.', 'This town is lucky to have you.', 'I like your whole... thing.', 'Hey. You\'re doing great.'],
  joke: ['What do you call a cop in bed? Undercover.', 'I\'d tell you a donut joke, but it\'s got a hole in it.', 'My car got a parking ticket. I WROTE it.', 'I arrested a mime once. He had the right to remain silent.'],
  ask: ['So, "$J". How\'s that going?', 'How do you even become "$J"?', 'What\'s the weirdest part of being "$J"?', 'You must have some stories.'],
  gripe: ['Everybody drives like a maniac here.', 'This town is falling apart.', 'Six dollars for a hot dog. SIX.', 'Monday. That\'s all. Just Monday.', 'I hate everybody too.'],
  hush: ['I was never here. Neither were you.', 'I didn\'t see anything. I never do.', 'Between us? The captain wears a wig.', 'Off the record: I\'m not even working.'],
  brag: ['I TASED MYSELF ONCE! TWICE!', 'I PARKED A CRUISER IN A LAKE!', 'TONIGHT IS GOING TO BE LEGENDARY!', 'NINE DONUTS. IN A ROW. NO WATER.'],
  odd: ['My left shoe has opinions about you.', 'The moon owes me money.', 'Are you also three raccoons?', 'I can hear Thursdays.', 'I blinked and missed April.'],
};

// How each kind of person is. `best` is what they love to hear and `okay` is fine. Everything else goes badly.
// `wants` is their favorite present.
export const MOODS = {
  grumpy: {
    best: 'gripe', okay: ['hush', 'ask'], wants: 'whiskey',
    open: ['What now?', 'If you\'re selling something, no.', 'It was better here before all the people.'],
    great: ['FINALLY. Somebody who gets it.', 'Ha. You\'re all right.'], fine: ['Hmph. Sure.', 'I guess.'], bad: ['Why are you still talking?', 'No.'],
  },
  shady: {
    best: 'hush', okay: ['joke', 'gripe'], wants: 'whiskey',
    open: ['You a cop right now, or just in general?', 'Who sent you?', 'Keep your voice down.'],
    great: ['I like how you don\'t see things.', 'See, THIS is why I like you.'], fine: ['Heh. Okay.', 'Maybe.'], bad: ['Why do you wanna know?', 'That sounded like a cop question.'],
  },
  tired: {
    best: 'nice', okay: ['gripe', 'hush'], wants: 'coffee',
    open: ['Sorry, I fell asleep. What?', 'Is it still today?', 'I\'ve been standing here since lunch.'],
    great: ['That\'s... really nice. I might cry.', 'Nobody ever asks me that.'], fine: ['Yeah. Tell me about it.', 'Mm-hm.'], bad: ['I\'m too tired for this.', 'Zzz. What? No.'],
  },
  friendly: {
    best: 'ask', okay: ['nice', 'joke'], wants: 'donuts',
    open: ['Hi there! Lovely night!', 'Oh, it\'s YOU! Hi!', 'You look like you need a hug.'],
    great: ['Oh, I could talk about that ALL night!', 'You\'re so sweet for asking!'], fine: ['Aw, that\'s fun!', 'Ha! Good one!'], bad: ['Oh. Well. Okay then.', 'That\'s not very nice.'],
  },
  cool: {
    best: 'joke', okay: ['hush', 'odd'], wants: 'beer',
    open: ['Sup.', 'Hey, it\'s the fuzz.', 'What\'s good?'],
    great: ['Heh. That\'s a good one.', 'Okay, okay. You\'re funny.'], fine: ['Right on.', 'Cool, cool.'], bad: ['Yikes.', 'That was a lot, man.'],
  },
  loud: {
    best: 'brag', okay: ['joke', 'nice'], wants: 'cocktail',
    open: ['HEY! HEY YOU! HEY!', 'ARE WE HAVING FUN YET?!', 'I CAN\'T HEAR MYSELF! ARE YOU TALKING?!'],
    great: ['YES! THAT\'S WHAT I\'M TALKING ABOUT!', 'HAHA! LEGEND!'], fine: ['HA! SURE!', 'NICE! I THINK!'], bad: ['WHAT? SPEAK UP!', 'BORING! BOOOO!'],
  },
  nervous: {
    best: 'nice', okay: ['ask', 'hush'], wants: 'hotdog',
    open: ['Did I do something?!', 'Oh no. Oh no, it\'s you.', 'I have a permit! For everything!'],
    great: ['Oh. OH. Thank you. Wow.', 'I feel a little better. A little.'], fine: ['O-okay. Sure.', 'Ha. Ha ha. Right?'], bad: ['Is that a THREAT?!', 'Please don\'t say things like that.'],
  },
  weird: {
    best: 'odd', okay: ['joke', 'hush'], wants: 'regret',
    open: ['You\'re early. You\'re always early.', 'Don\'t step on that. ...Too late.', 'I counted your teeth. Good number.'],
    great: ['FINALLY. Someone who SEES it.', 'Yes. Yes! The raccoons! YES.'], fine: ['Interesting. Interesting...', 'The pigeons said you\'d say that.'], bad: ['You smell normal. I don\'t like it.', 'Hm. Wrong answer. Very wrong.'],
  },
};

// The ones you'll want to know. Whatever isn't here comes from their mood.
export const FOLK = {
  'Agnes Bloom': {
    wants: 'donuts', best: 'nice', okay: ['ask', 'hush'],
    great: ['Such lovely manners. Not like the last one.', 'You\'re a good kid. I can use a good kid.'], bad: ['Language, dearie.', 'My nephew talked like that. Once.'],
  },
  Kev: { wants: 'hotdog', great: ['Haha. Dude. DUDE.', 'You\'re not like other cops, man.'] },
  'Donny Two-Shoes': { wants: 'beer', best: 'hush', okay: ['ask', 'joke'], great: ['Now THAT\'S a customer.', 'You and me? We never met. I love it.'] },
  Bilbottom: { wants: 'soda', best: 'joke', okay: ['ask', 'nice'], open: ['I met you already. Tomorrow.', 'The big one behind me is named Gary.', 'I\'m barefoot on purpose.'], great: ['Gary likes you. Gary doesn\'t like ANYBODY.', 'Hehehe. You get it. Nobody gets it.'] },
  'Omar Haddad': { open: ['Checking in? Please say no.', 'Every room has a smell. You get used to it.', 'Third night shift in a row.'] },
  'Walt Humphrey': { open: ['WELCOME TO MATTRESS KINGDOM! WE\'RE CLOSED!', 'I SLEEP ON THE MERCHANDISE! NOBODY CAN STOP ME!', 'KING SIZE! QUEEN SIZE! I\'VE GOT THE WHOLE ROYAL FAMILY!'] },
  'Tina Vance': { open: ['Want a tattoo? I do cops half price. And half good.', 'Third anchor today. It\'s not even four.', 'Nice arms. Blank, though.'] },
  'Yuki Tan': { open: ['You look hungry. You ALWAYS look hungry.', 'The broth has been going since 2009!', 'I named a noodle after you. It\'s the crooked one.'] },
  'Milo Grant': { open: ['DO YOU EVEN LIFT? IT\'S OKAY IF YOU DON\'T! BUT DO YOU?', 'THE GYM IS TINY! THE GAINS ARE NOT!', 'LEG DAY WAS YESTERDAY! I CAN\'T FEEL THEM!'] },
  'Dot Willis': { open: ['Lost a sock? They all end up here.', 'Agnes and the girls are knitting. Don\'t bother them unless you\'ve got donuts.', 'Don\'t mind the noise from the basement. It\'s the... pipes.'] },
  'Ethel Crumb': { wants: 'donuts', open: ['Is that one with us, Agnes?', 'I used to drive the car. What car? Exactly.', 'Knit, purl, knit, purl, forget what you saw.'] },
  'Mabel Ruiz': { wants: 'donuts', open: ['WHAT\'S THAT, DEAR?', 'I can\'t hear a thing. That\'s why they keep me.', 'Is it Tuesday? It smells like Tuesday.'] },
};

export const CHAT = {
  bye: ['Gotta go.', 'Anyway. Bye.', 'I should go.'],
  give: 'Here. I got you this. ($G)',
  // They've got your number already
  known: ['Hey, it\'s you!', 'There you are!', 'Look who it is.', 'Hey, $P.'],
  busy: ['We just talked.', 'You again? Already?', 'I\'ve got nothing new since a minute ago.', 'Give it a minute, will you?'],
  love: ['My FAVORITE! How did you KNOW?', 'You remembered! Nobody remembers!', 'For ME? Oh, you\'re the best.'],
  thanks: ['Oh! Thanks! I was kind of hoping for $W, but still.', 'That\'s nice of you. Next time, $W?', 'Thanks. If you ever find $W, think of me.'],
  silent: ['...Okay. Good talk.', 'You just stood there. For a while.'],
  hate: ['I remember what you did.', 'Get away from me.', 'You\'ve got some nerve, talking to me.', 'I\'m not talking to you.'],
  favor: ['Here. You look broke. Don\'t argue.', 'Take this. Get yourself something nice.', 'I had a good day. Now you do too.'],
  friend: ['For you? Always.', 'Anything you need, you just say so.', 'You know you\'re my favorite cop, right?'],
  cheers: ['CHEERS!', 'I LOVE THIS PERSON!', 'TO DALE\'S!', 'FREE BEER!'],
  knock: ['Come in, quick. Shut the door.', 'You know where the couch is.', 'You were never here. Get in.'],
  strangers: ['Do I know you? No. No I don\'t.', 'This isn\'t a hotel.', 'I only open that door for friends.'],
};
export const WANTS = { coffee: 'a coffee', donuts: 'a donut', hotdog: 'a hot dog', beer: 'a beer', whiskey: 'a whiskey', cocktail: 'a Tipsy Sunrise', regret: 'a Regret' };

// Agnes's side business
export const ERRANDS = {
  deliver: ['Agnes sent this? I\'ll put it with the others.', 'Is it ticking? It\'s ticking. Great. Thanks.', 'You never saw me. I never saw a box.'],
  // Somebody owes her money. What do you say?
  collect: ['Agnes? I don\'t know any Agnes!', 'I was going to pay her TOMORROW!', 'Oh no. She sent somebody.'],
  pay: ['FINE! Take it! Tell her we\'re even!', 'Here! All of it! Please don\'t let her knit me anything!'],
  wont: ['You\'ll never catch me!', 'I\'m not paying for a SCARF!', 'Tell her I moved!'],
  zapped: ['TELL AGNES I\'M SORRY!', 'OKAY! I\'LL RETURN THE SCARF!'],
  done: ['Lovely work, dearie. There\'s a little something in your pocket.', 'You\'re a natural. Your mother must be so proud.', 'I knew I could count on you.'],
  failed: ['I\'m not angry, dearie. Just disappointed.', 'The last one who let me down moved away. Suddenly.'],
  start: ['Off you go, dearie. Wear a coat.', 'Don\'t be long. My stories are on at ten.', 'And stand up straight when you do it.'],
};
export const DEBT = [
  { best: ['nervous', 'tired', 'friendly'], text: 'Agnes says hi.' },
  { best: ['grumpy', 'shady', 'cool'], text: 'Pay up. We both have places to be.' },
  { best: ['loud', 'weird'], text: 'She\'s knitting something. It has YOUR name on it.' },
];
