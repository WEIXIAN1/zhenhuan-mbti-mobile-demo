import { readContent } from './content-source.mjs';
import { validateSchema } from './validate-schema.mjs';

export function validateContent(data) {
  validateSchema(data);
  const fail = (message) => { throw new Error('[content] ' + message); };
  const require = (condition, message) => { if (!condition) fail(message); };
  const isObject = (value) => value && typeof value === 'object' && !Array.isArray(value);
  const nonempty = (value) => typeof value === 'string' && value.trim().length > 0;
  const keys = (obj, fields, label) => {
    require(isObject(obj), label + ' must be an object');
    for (const field of fields) require(field in obj, label + ' missing ' + field);
  };
  const exactKeys = (obj, fields, label) => {
    keys(obj, fields, label);
    require(Object.keys(obj).length === fields.length, label + ' has unexpected fields');
  };
  const equalArray = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const functionKeys = ['Ni', 'Ne', 'Si', 'Se', 'Ti', 'Te', 'Fi', 'Fe'];
  const mbtiPattern = /^[IE][NS][TF][JP]$/;
  const isFunction = (x) => functionKeys.includes(x);

  keys(data, ['version', 'cast', 'functionMap', 'rounds'], 'content');
  require(data.version === 2, 'version must be 2');
  keys(data.functionMap, ['traits', 'functionBrief', 'typeStacks', 'choiceFunctionMap'], 'functionMap');
  const maps = data.functionMap;
  exactKeys(maps.traits, functionKeys, 'traits');
  exactKeys(maps.functionBrief, functionKeys, 'functionBrief');
  for (const key of functionKeys) {
    require(nonempty(maps.traits[key]), 'empty trait name ' + key);
    require(nonempty(maps.functionBrief[key]), 'empty function brief ' + key);
  }
  require(Object.keys(maps.typeStacks).length === 16, '16 MBTI stacks required');
  for (const [type, stack] of Object.entries(maps.typeStacks)) {
    require(mbtiPattern.test(type), 'invalid MBTI stack ' + type);
    require(Array.isArray(stack) && stack.length === 4 && stack.every(isFunction) && new Set(stack).size === 4, 'invalid function stack ' + type);
  }
  for (const [tag, functions] of Object.entries(maps.choiceFunctionMap)) {
    require(nonempty(tag) && Array.isArray(functions) && functions.length >= 1 && functions.every(isFunction), 'invalid choice map ' + tag);
  }

  require(Array.isArray(data.cast) && data.cast.length === 16, 'cast must contain exactly 16 entries');
  const ids = new Set(), types = new Set(), portraits = new Set();
  const spriteIds = new Set(['zhenhuan', 'huafei', 'anlingrong', 'emperor']);
  for (const [i, persona] of data.cast.entries()) {
    const label = 'cast[' + i + ']';
    keys(persona, ['mbti','character','title','id','portrait','stack','virtues','trait'], label);
    require(nonempty(persona.character) && nonempty(persona.title) && nonempty(persona.trait), label + ' has empty text');
    require(/^[a-z0-9-]+$/.test(persona.id) && !ids.has(persona.id), label + ' invalid or duplicate id');
    require(mbtiPattern.test(persona.mbti) && !types.has(persona.mbti), label + ' invalid or duplicate MBTI');
    require(Number.isInteger(persona.portrait) && persona.portrait >= 0 && persona.portrait < 16 && !portraits.has(persona.portrait), label + ' invalid or duplicate portrait slot');
    require(equalArray(persona.stack, maps.typeStacks[persona.mbti]), label + ' stack does not match mapping');
    require(equalArray(persona.virtues, persona.stack.slice(0, 2)), label + ' virtues do not match dominant and auxiliary functions');
    if ('sprite' in persona) require(spriteIds.has(persona.sprite), label + ' invalid sprite reference');
    ids.add(persona.id); types.add(persona.mbti); portraits.add(persona.portrait);
  }
  const actorIds = new Set([...ids, ...spriteIds]);

  require(Array.isArray(data.rounds) && data.rounds.length === 10, 'rounds must contain exactly 10 entries');
  const scenes = new Set(), sceneArts = new Set();
  for (const [i, round] of data.rounds.entries()) {
    const label = 'rounds[' + i + ']';
    keys(round, ['title','scene','speaker','speakerId','text','cast','focus','choices','sceneArt','palace','lesson'], label);
    for (const field of ['title','scene','speaker','text','palace','lesson']) require(nonempty(round[field]), label + ' has empty ' + field);
    require(!scenes.has(round.scene), label + ' duplicate scene');
    scenes.add(round.scene);
    require(Number.isInteger(round.sceneArt) && round.sceneArt >= 0 && round.sceneArt < 10 && !sceneArts.has(round.sceneArt), label + ' invalid or duplicate scene art');
    sceneArts.add(round.sceneArt);
    require(actorIds.has(round.speakerId), label + ' invalid speaker');
    require(isObject(round.cast) && Object.values(round.cast).every((id) => spriteIds.has(id)), label + ' invalid stage cast');
    require(Object.values(round.cast).includes(round.focus), label + ' focus must be displayed in cast');
    require(Array.isArray(round.choices) && round.choices.length === 4, label + ' must contain exactly 4 choices');
    const labels = new Set();
    for (const [j, choice] of round.choices.entries()) {
      const name = label + '.choices[' + j + ']';
      keys(choice, ['label','text','traits','principles','fit','delta','recap'], name);
      require(nonempty(choice.label) && nonempty(choice.text) && nonempty(choice.recap) && !labels.has(choice.label), name + ' has missing or duplicate content');
      labels.add(choice.label);
      require(Array.isArray(choice.principles) && choice.principles.length && choice.principles.every((x) => x in maps.choiceFunctionMap), name + ' invalid principles');
      const expected = [...new Set(choice.principles.flatMap((x) => maps.choiceFunctionMap[x]))];
      require(equalArray(choice.traits, expected), name + ' does not match Jungian function mapping');
      require(Number.isInteger(choice.fit) && choice.fit >= -1 && choice.fit <= 3, name + ' fit out of range');
      exactKeys(choice.delta, ['heart','prestige','clarity'], name + '.delta');
      require(Object.values(choice.delta).every((x) => Number.isInteger(x) && x >= -100 && x <= 100), name + ' invalid state delta');
    }
  }

  return { personas: data.cast.length, rounds: data.rounds.length, branches: data.rounds.reduce((n, r) => n + r.choices.length, 0) };
}

if (process.argv[1] && new URL('file://' + process.argv[1]).href === import.meta.url) {
  const result = validateContent(await readContent());
  console.log('content valid:', result.personas + ' personas,', result.rounds + ' rounds,', result.branches + ' choices');
}
