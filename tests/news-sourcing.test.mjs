import test from "node:test";
import assert from "node:assert/strict";
import { parseNewsSourcing, matchesNewsSourcing } from "../src/lib/news-sourcing.ts";

test("sourcing filters accept only one recognized value",()=>{
  assert.equal(parseNewsSourcing("confirmed"),"confirmed");
  assert.equal(parseNewsSourcing("reported"),"reported");
  for(const raw of [["confirmed","reported"],"leaks","",undefined])assert.equal(parseNewsSourcing(raw),undefined);
});
test("confirmed and reported are separate and never guessed from headlines",()=>{
  const confirmed={sourcing:"confirmed"};
  const report={sourcing:"sources",badge:"official"};
  const rumor={sourcing:"rumour"};
  const official={badge:"official"};
  const unmarked={category:"leaks"};
  assert.deepEqual([confirmed,report,rumor,official,unmarked].map(a=>matchesNewsSourcing(a,"confirmed")),[true,false,false,true,false]);
  assert.deepEqual([confirmed,report,rumor,official,unmarked].map(a=>matchesNewsSourcing(a,"reported")),[false,true,true,false,false]);
  assert.equal(matchesNewsSourcing(unmarked,undefined),true);
});
