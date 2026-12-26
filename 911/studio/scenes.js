// Playable sketches by event ID, linked from the timeline and the player. A
// sketch that covers other events as well names them, and shows their questions
// after its own.
export const sketches = {
    'bowman-speech':{href:'studio/?scene=bowman-speech', length:'0:19', also:['new-pearl-harbor-report','zogby-survey']},
    'building-7-collapse':{href:'studio/?scene=building-7-collapse', length:'0:19'},
    'clean-break':{href:'studio/?scene=clean-break', length:'0:18'},
    'hijacking-order':{href:'studio/?scene=hijacking-order', length:'0:19', also:['risk-assessment','insurance-requirement','insurance-coverage','tower-leases']},
    'north-tower-studio':{href:'studio/', length:'0:16'},
    'odigo-haaretz':{href:'studio/?scene=odigo-haaretz', length:'0:18'}
};
export const covered = id => [id, ...(sketches[id].also || [])];
export const sketchOf = event => sketches[event] || Object.values(sketches).find(s => s.also?.includes(event));
