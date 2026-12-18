import { readFileSync } from "node:fs";
import ts from "typescript";
const lib={};
export function read(name){
 if(lib[name])return lib[name];
 const mod={exports:{}};
 new Function("exports","module","require",ts.transpileModule(readFileSync("lib/"+name+".ts","utf8"),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText)(mod.exports,mod,k=>read(k.slice(2)));
 return lib[name]=mod.exports;
}
