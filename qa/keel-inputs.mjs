// Fixed key durations for the YX-08, in ticks at 120 Hz. No in-game
// guidance reads this file. Each segment begins after releasing all keys.
export const dock=[[30,'aqw'],[86,'qw'],[298,'w'],[6810,''],[464,'s'],[84,'qs'],[28,'aqs'],[152,''],[380,'x']]
export const approach=[[26,'lb'],[95,'l'],[140,''],[210,'w'],[5795,'']]
export const align=[[60,'rb'],[164,'b'],[100,'']]
// Separate run starting at the Saturn trial exit. Full field thrust, then
// retro and lateral pulses to arrive just above orbiting ice at low drift.
export const brake=[[5976,'w'],[5940,'s'],[41,'sd'],[55,'sz'],[43,'dz']]
// Switch the field drive off before descending with conventional jets.
export const descend=[[120,'wa'],[720,'']]
// After approach through the low Saturn branch, descend on conventional jets.
export const lowPass=[[360,'q'],[1560,'']]
