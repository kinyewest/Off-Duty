// Everyone who lives in Tipsy City: names, jobs, personalities, and what they say.
import { UNIFORM } from '../shared/config.js';
import { seededRandom } from '../shared/city.js';

export const TOWNSFOLK = [
  ['Marge Pickett', 'retired bus driver', 'grumpy'],
  ['Donny Two-Shoes', 'shoe salesman', 'shady'],
  ['Priya Lund', 'night nurse', 'tired'],
  ['Big Carl', 'pizza guy', 'friendly'],
  ['Tina Vance', 'tattoo artist', 'cool'],
  ['Walt Humphrey', 'mattress king', 'loud'],
  ['Gus Pappas', 'butcher', 'shady'],
  ['Lola Reyes', 'karaoke host', 'loud'],
  ['Kev', 'nobody knows', 'cool'],
  ['Nadia Brooks', 'dentist', 'nervous'],
  ['Old Pete', 'professional bench sitter', 'grumpy'],
  ['Sasha Cole', 'taxi driver', 'tired'],
  ['Benny Marsh', 'pet psychic', 'weird'],
  ['Rhonda Fitch', 'bank teller', 'nervous'],
  ['Milo Grant', 'gym owner', 'loud'],
  ['Yuki Tan', 'noodle chef', 'friendly'],
  ['Father Doug', 'part-time priest', 'weird'],
  ['Stacy Malone', 'wig stylist', 'cool'],
  ['Lenny Cruz', 'mechanic', 'shady'],
  ['Dot Willis', 'laundromat owner', 'friendly'],
  ['Omar Haddad', 'hotel clerk', 'tired'],
  ['Trish Bell', 'donut baker', 'friendly'],
  ['Hank Dobbs', 'bail bondsman', 'grumpy'],
  ['Zed', 'street magician', 'weird'],
  ['Carla Finn', 'news reporter', 'nervous'],
  ['Uncle Ray', 'somebody\'s uncle', 'friendly'],
  ['Marv Stone', 'taxi driver', 'grumpy'],
  ['Gloria Fig', 'driving instructor', 'nervous'],
  ['Pudge', 'food blogger', 'loud'],
  ['Agnes Bloom', 'knitting champion', 'friendly'],
  ['Rico Salt', 'used car salesman', 'shady'],
  ['Wendy Cho', 'bread delivery', 'tired'],
  ['Bart Lowe', 'wedding DJ', 'cool'],
  ['Neville', 'owns 40 clocks', 'weird'],
];
// For when we run out
export const MORE_TOWNSFOLK = [
  ['Joyce Kettle', 'piano tuner', 'friendly'],
  ['Tiny', 'very tall', 'cool'],
  ['Cousin Bev', 'sells candles', 'loud'],
  ['Earl Junior', 'waiting for a bus', 'tired'],
  ['Mona Quick', 'speed reader', 'nervous'],
  ['Sven', 'between jobs', 'weird'],
  ['Patty Cakes', 'cake decorator', 'grumpy'],
  ['Lou', 'just Lou', 'shady'],
  ['Wanda Crisp', 'tests mattresses', 'tired'],
  ['Gus Pepperidge', 'retired mailman', 'grumpy'],
  ['Tammy Voss', 'sells timeshares', 'shady'],
  ['Little Rick', 'six foot five', 'cool'],
  ['Bernice Dobbs', 'bingo champion', 'loud'],
  ['Curtis Plum', 'plays the tuba', 'weird'],
  ['Nadia Frost', 'dentist', 'nervous'],
  ['Hank Mudd', 'digs holes', 'tired'],
  ['Opal Winkle', 'feeds the pigeons', 'friendly'],
  ['Vince Marlow', 'sells watches', 'shady'],
  ['Trudy Beans', 'coffee expert', 'loud'],
  ['Omar Finch', 'birdwatcher', 'friendly'],
  ['Stan Gravy', 'line cook', 'grumpy'],
  ['Lola Sparks', 'electrician', 'cool'],
  ['Petey Wax', 'candle maker', 'weird'],
  ['Ruth Noodle', 'soup critic', 'grumpy'],
  ['Dex Carver', 'mall skater', 'cool'],
  ['Mabel Thorn', 'florist', 'friendly'],
  ['Ned Pudding', 'afraid of birds', 'nervous'],
  ['Yolanda Fizz', 'runs a car wash', 'loud'],
  ['Clint Sock', 'lost his other shoe', 'weird'],
  ['Hilda Brisk', 'walks very fast', 'nervous'],
  ['Ray Dunk', 'basketball coach', 'loud'],
  ['Suki Lane', 'night driver', 'tired'],
  ['Barry Clamp', 'plumber', 'grumpy'],
  ['Gwen Tuck', 'tailor', 'friendly'],
  ['Moose', 'bouncer', 'cool'],
  ['Dottie Crumb', 'baker', 'friendly'],
  ['Felix Shade', 'sells sunglasses at night', 'shady'],
  ['Irma Klunk', 'fixes washing machines', 'grumpy'],
  ['Teddy Blunt', 'very honest', 'loud'],
  ['Paula Drift', 'parking lot attendant', 'tired'],
  ['Zeke Hollow', 'ghost hunter', 'weird'],
  ['Carmen Bell', 'music teacher', 'friendly'],
  ['Otis Rake', 'gardener', 'tired'],
  ['Jenny Quill', 'writes complaints', 'nervous'],
  ['Mickey Stub', 'sells used tickets', 'shady'],
  ['Greta Bolt', 'mechanic', 'cool'],
  ['Wally Peas', 'picky eater', 'grumpy'],
  ['Fern Dibble', 'collects spoons', 'weird'],
  ['Louie Tan', 'lifeguard, no beach', 'cool'],
  ['Pam Hustle', 'has four jobs', 'tired'],
  ['Arnie Flask', 'bartender on break', 'shady'],
  ['Shirley Knott', 'says no a lot', 'grumpy'],
  ['Duke Biscuit', 'dog groomer', 'friendly'],
  ['Ivy League', 'dropped out', 'cool'],
  ['Norm Average', 'completely normal', 'nervous'],
  ['Candy Barr', 'dentist\'s worst enemy', 'loud'],
  ['Rusty Hinge', 'opens doors', 'weird'],
  ['Eileen Dover', 'yoga teacher', 'friendly'],
  ['Chip Munk', 'works at the park', 'nervous'],
  ['Rosa Vance', 'taxi dispatcher', 'loud'],
  ['Kirk Lumber', 'furniture mover', 'tired'],
  ['Penny Slots', 'feeling lucky', 'shady'],
  ['Sal Monella', 'health inspector', 'nervous'],
  ['Blanche Oates', 'makes porridge', 'grumpy'],
  ['Theo Marsh', 'frog enthusiast', 'weird'],
  ['Kiki Dunn', 'DJ', 'cool'],
  ['Walt Zipper', 'always cold', 'nervous'],
  ['Agatha Pine', 'solves crosswords', 'friendly'],
];

export const COPS = ['Officer Dunn', 'Officer Mills', 'Sgt. Kowalski', 'Officer Park', 'Officer Boone', 'Officer Tate', 'Cpl. Ortiz', 'Officer Nash',
  'Officer Quill', 'Sgt. Barlow', 'Officer Finch', 'Officer Vega'];

export const LINES = {
  grumpy: ['What do you want?', 'My taxes pay for you, you know.', 'Keep walking.'],
  shady: ['You didn\'t see me here.', 'I got nothin\'. Today.', 'You off duty? Really off duty?'],
  tired: ['I\'ve been up for 19 hours.', 'Is it morning yet?', 'Coffee. Please.'],
  friendly: ['Hey! Good to see you out of uniform!', 'Tell Dale I said hi!', 'Stay safe out there, bud!'],
  cool: ['Sup.', 'Nice night.', 'You\'re alright, for a cop.'],
  loud: ['THERE THEY ARE! WAIT, WHO ARE YOU?', 'BIG NIGHT TONIGHT!', 'WOOO!'],
  nervous: ['Am I in trouble?!', 'I didn\'t do it. Whatever it is.', 'Is that thing loaded?'],
  weird: ['The pigeons know.', 'I dreamed about you. You were a boat.', 'Smell that? Thursday.'],
  cop: ['Enjoy your night off.', 'Stay out of trouble. For once.', 'Cap says hi. He\'s still mad.', 'Don\'t make me do paperwork.'],
  dale: ['Rough shift, huh?', 'Whatever you did, I didn\'t see it.', 'If you\'re ever in trouble, just ask. I\'ve got a back room.'],
  // Before work
  daleMorning: ['Bit early, isn\'t it?', 'Don\'t you have a job?', 'We open when you get off work.'],
  copMorning: ['You\'re gonna be late.', 'Captain\'s in a mood today.', 'Oh good. You\'re alive.'],
  uniform: ['Morning, officer.', 'Nice hat.', 'Is that a costume?', 'Oh no. What did I do?', 'You clean up okay!'],
  // Dale, when somebody needs the back room
  hide: ['Get in the back. Quick.', 'In the back. You were never here.', 'Again? Go. GO.'],
  cover: ['Nobody back there but the rats.', 'Haven\'t seen them. Want a drink?', 'They went that way. No, the other way.', 'You got a warrant?'],
};

// Things people say about cars, usually yours
export const CAR_LINES = {
  honk: ['MOVE IT!', 'The light is GREEN!', 'Some of us have places to be!', 'Hey! Road! Me! Driving!'],
  crash: ['MY CAR!', 'Did you even LOOK?!', 'This is a rental!', 'Oh, my insurance...', 'WHO TAUGHT YOU TO DRIVE?!'],
  stolen: ['HEY! MY CAR!', 'You can\'t just TAKE it!', 'My groceries are in there!', 'POLICE! Oh wait. You ARE police.'],
  oops: ['Oh no. Oh no no no.', 'They came out of NOWHERE!', 'I barely touched them!'],
  quit: ['Forget it. I\'m walking.', 'I\'m done. Keep the car.', 'Bus. Next time, the bus.'],
  dodge: ['WHOA!', 'WATCH IT!', 'I\'M WALKING HERE!', 'MANIAC!'],
  out: ['OUT OF THE CAR!', 'Step out of the vehicle!', 'License and registration. And your HANDS.'],
};

export const SHOUTS = {
  flee: ['AAAAH!', 'OH NO NO NO!', 'THEY\'VE GOT A GUN!', 'NOT TODAY!', 'HELP!'],
  hit: ['OW! WHO DOES THAT?!', 'That HURT, you maniac!', 'I came in for ONE drink!', 'WHAT did I ever do to you?!'],
  call: ['Hello, police?!', 'Yeah, one of YOUR guys!', 'Send everybody!'],
  spot: ['HEY! STOP RIGHT THERE!', 'YOU\'RE COMING WITH ME!', 'SERIOUSLY?! AGAIN?!'],
  lost: ['Where\'d they go?', 'Spread out!', 'I had them...'],
  tased: ['BZZZZRRT!', 'GAAAHHHH!', 'WHYYYY!'],
  cuffed: ['Is this legal?!', 'These are TIGHT.', 'You\'re off duty!', 'I want a lawyer!', 'My nose itches...'],
  pee: ['...I peed.', 'Don\'t look at me.', 'It\'s water. IT\'S WATER.'],
  handsUp: ['DON\'T SHOOT!', 'WHOA! Easy! EASY!', 'Not the face!', 'I have a CAT!'],
  robbed: ['TAKE IT! TAKE IT ALL!', 'That was for my BIRTHDAY!', 'You\'re a COP!', 'Here! Just GO!'],
  broke: ['You already TOOK everything!', 'I\'ve got a coupon! That\'s ALL!', 'There\'s nothing LEFT!'],
  gunDown: ['PUT IT DOWN!', 'GUN! GUN!', 'Bad idea. BAD IDEA.'],
  payback: ['You picked the WRONG store!', 'Say hello to my insurance!', 'NOBODY robs ME!'],
  hot: ['What is THAT in your hand?!', 'Is that what I think it is?!', 'You have GOT to be kidding me. Drop it!'],
  swerving: ['PULL OVER!', 'Are you DRUNK?!', 'You just waved at a mailbox! PULL OVER!'],
  fire: ['I\'M ON FIRE!', 'HOT HOT HOT HOT!', 'STOP DROP AND WHAT?!', 'MY EYEBROWS!', 'IT BURNS! IT ACTUALLY BURNS!'],
  splutter: ['That\'s not a good sound.', 'Why does it smell like lunch?', 'Come on, start... uh oh.'],
  pukedOn: ['MY FACE! IT\'S ON MY FACE!', 'IS THAT A HOT DOG?!', 'IT\'S IN MY MOUTH!', 'WHY IS IT WARM?!', 'This was a NEW SHIRT!'],
  gunked: ['IS THAT FROM THE SEWER?!', 'IT\'S IN MY EARS!', 'THERE\'S A FISH IN MY SHIRT!', 'I JUST HAD A SHOWER! IN MARCH!', 'WHY IS IT CHUNKY?!', 'SOMETHING IN IT IS MOVING!'],
  smell: ['Did you just come out of the GROUND?', 'What is that SMELL?', 'Is that... you?', 'Sewer people. I KNEW it.'],
  gross: ['EW!', 'Oh, that\'s nice. That\'s real nice.', 'On my SHOES?!', 'Somebody get a mop!'],
};

// Shopkeepers, when they won't sell you anything
export const SHOP_LINES = {
  mad: ['YOU?! Get OUT!', 'You\'ve got some NERVE.', 'You robbed me TODAY!'],
  chased: ['Not with the cops behind you!', 'Lose the cops first!', 'I don\'t want any trouble!'],
  loser: 'Nothing. That\'s how they get you.',
};

// When you slip them some cash
export const BRIBE_LINES = {
  took: ['Never saw you before in my life.', 'What crime? I see no crime.', 'Dispatch? False alarm. Yep. Just a raccoon.', 'My kid needs braces. GO.', 'Pleasure doing business, citizen.'],
  away: ['You know what? I think I\'ve got something in my eye.', 'I\'m on break. A LONG break.', 'Whatever you\'re about to do, I\'m looking at that cloud.'],
  again: ['I\'m not looking! See? Not looking.', 'You already paid. Go be a menace.'],
  broke: ['That\'s it? That\'s INSULTING.', 'I make more than that finding quarters.', 'Come back with real money.'],
};

// How each cop thinks. Everybody takes a bribe. `likes` scores what you say to them, and `hint` is how you can tell.
export const COP_TYPES = {
  greedy: { best: 'bribe', likes: { bribe: 3, friend: 1, guilt: 0, excuse: -1 }, hint: 'And with what they pay me...' },
  softie: { best: 'guilt', likes: { guilt: 2, friend: 1, excuse: 0, bribe: 3 }, hint: 'I hate this part of the job.' },
  buddy: { best: 'friend', likes: { friend: 2, excuse: 1, guilt: 0, bribe: 3 }, hint: 'I thought we were friends, man.' },
  joker: { best: 'excuse', likes: { excuse: 2, guilt: 1, friend: 0, bribe: 3 }, hint: 'This better be a good story.' },
};
export const COP_TYPE_OF = {
  'Officer Dunn': 'greedy', 'Officer Mills': 'softie', 'Sgt. Kowalski': 'buddy', 'Officer Park': 'joker',
  'Officer Boone': 'greedy', 'Officer Tate': 'softie', 'Cpl. Ortiz': 'buddy', 'Officer Nash': 'joker',
  'Officer Quill': 'joker', 'Sgt. Barlow': 'greedy', 'Officer Finch': 'softie', 'Officer Vega': 'buddy',
};
export const TALK_LINES = {
  early: ['Really? BEFORE work?', 'It\'s not even nine yet.', 'You\'re on shift in an hour. What is WRONG with you?'],
  caught: [
    ['Really? On your night off?', 'You again. Give me one reason.', 'Hands where I can see them.'],
    ['Somebody got SHOT. Start talking.', 'This is bad. Like, really bad.'],
  ],
  say: {
    bribe: ['There\'s $N in it for you.', 'You dropped this $N.', 'Lunch is on me. Here\'s $N.'],
    donut: ['...Donut?', 'I got you donuts. A whole box.', 'Hey, are these yours? They\'re glazed.'],
    friend: ['Who covered your shift last month?', 'We went to the academy together!', 'I was at your WEDDING.'],
    guilt: ['It\'s been the worst week of my life.', 'If I lose this badge I lose everything.', 'Please. My mom thinks I\'m doing great.'],
    excuse: ['That was my evil twin.', 'It\'s for a training video.', 'A raccoon grabbed my hand.'],
  },
  great: ['Heh. Okay. Go on.', 'Now you\'re talking.', '...Okay, that got me.'],
  okay: ['Hm. Maybe. What else?', 'I\'m listening.'],
  donut: ['...Is that jelly?', 'Mmf. Okay. Go on.', 'I shouldn\'t. I\'m going to.'],
  bad: ['Wow. No. Try again.', 'You\'re making this worse.', 'That\'s what you went with?'],
  won: {
    arrest: ['Get out of here before I change my mind.', 'I didn\'t see anything. GO.'],
    out: ['Fine. Door\'s open. You owe me.'],
    clip: ['Here. For your... paperwork.'],
  },
  lost: ['Sit down.', 'Nope. Enjoy the bunk.'],
};

const SKIN = ['#f1c9a5', '#e0ac7e', '#c68b5c', '#9a6440', '#6f4529', '#f6d7be', '#d9a27a', '#5a3825', '#b57a4c'];
const HAIR = ['#2b1d16', '#5a3a22', '#a8702f', '#d9b36a', '#8c8c92', '#b0432e', '#3f3352', '#17130f', '#7a4a2a', '#e6cf9a', '#d8d6d0'];
const SHIRT = ['#c4513f', '#3f76a8', '#d8a23a', '#4f8a5b', '#7a4f96', '#d6d2c8', '#2f3646', '#c97a9a', '#5aa39a', '#8c3b3b', '#e08a4a', '#6f8fbf', '#a9b86a'];
const PANTS = ['#2f3b57', '#4a4238', '#23232b', '#6b5b46', '#4b5a4a', '#7a7468', '#5b2f38', '#54749a'];
const STYLES = ['short', 'long', 'bald', 'cap', 'bun', 'mohawk', 'afro'];

export function randomLook(rnd) {
  const of = (list) => list[Math.floor(rnd() * list.length)];
  return {
    skin: of(SKIN), hair: of(HAIR), shirt: of(SHIRT), pants: of(PANTS), style: of(STYLES),
    size: Math.round((0.91 + rnd() * 0.17) * 100) / 100,
    wide: Math.round((0.9 + rnd() * 0.35) * 100) / 100,
  };
}

export const copLook = (rnd) => ({ ...randomLook(rnd), ...UNIFORM });
// Everybody in town looks like themselves in every game you play. `any` is for people without a name.
export function lookOf(name, any) {
  if (!name || name === 'Somebody') return any;
  let n = 2166136261;
  for (const c of name) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  const own = { ...randomLook(seededRandom(n >>> 0)), seed: n >>> 0 }; // the seed picks their face, see client/models.js
  return COP_TYPE_OF[name] ? { ...own, ...UNIFORM } : own;
}
export const DALE_LOOK = { skin: '#e0ac7e', hair: '#8c8c92', shirt: '#5a6b4a', pants: '#3a332c', style: 'dale', size: 1.03, wide: 1.25 };
