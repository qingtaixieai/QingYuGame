/** Public visible equipment only; no inventory, stats or private targeting data. */
export type AppearanceSpec = {mainHand:string|null;offHand:string|null;body:string|null};
export type AppearanceSource = {appearance?:AppearanceSpec;weapon?:string|null;offhand?:string|null;body?:string|null;color?:string;kind?:string;species?:string|null;life?:string;shieldRaised?:boolean};
export type EquipmentVisual = {family:string;grip:'one'|'two';scale:number};
export const MODEL_VERSION='rig-v2';
const registry:Record<string,EquipmentVisual>={
 unarmed:{family:'unarmed',grip:'one',scale:1},claws:{family:'claw',grip:'one',scale:1},
 skinning_knife:{family:'sword',grip:'one',scale:.65},
 stone_sword:{family:'sword',grip:'one',scale:1},sword:{family:'sword',grip:'one',scale:1},
 axe:{family:'axe',grip:'one',scale:1},spear:{family:'spear',grip:'two',scale:1},
 flail:{family:'flail',grip:'two',scale:1},pickaxe:{family:'pick',grip:'two',scale:1},
 short_bow:{family:'bow',grip:'two',scale:1},bow:{family:'bow',grip:'two',scale:1},crossbow:{family:'crossbow',grip:'two',scale:1},
 buckler:{family:'buckler',grip:'one',scale:1},tower_shield:{family:'tower',grip:'two',scale:1},
 light_armor:{family:'light',grip:'one',scale:1},
};
export function equipmentVisual(code:string|null|undefined,slot:'mainHand'|'offHand'|'body'):EquipmentVisual{
 if(!code)return {family:'none',grip:'one',scale:1};
 return registry[code]??{family:slot==='body'?'armor':slot==='offHand'?'shield':'sword',grip:'one',scale:1};
}
export function appearanceOf(a:AppearanceSource):AppearanceSpec{
 if(a.appearance)return {mainHand:a.appearance.mainHand,offHand:a.appearance.offHand,body:a.appearance.body};
 return {mainHand:a.weapon??null,offHand:a.offhand??null,body:a.body??null};
}
export function appearanceKey(a:AppearanceSource){const gear=appearanceOf(a);return JSON.stringify([MODEL_VERSION,a.color,a.kind,a.species,gear.mainHand,gear.offHand,gear.body,a.life,!!a.shieldRaised]);}
