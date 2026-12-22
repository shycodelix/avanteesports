import assert from "node:assert/strict";
import test from "node:test";
import { eventSearchTerms, matchesEventSearch } from "../src/lib/event-search.ts";

test("event search folds Vietnamese and non-decomposing Latin accents", () => {
  const event = {
    name: "Acer Việt Nam Predator League",
    venue: "Nhà thi đấu Phú Thọ",
    city: "Łódź",
    country: "VN",
    blurb: "Giải đấu Esport",
  };
  assert.equal(matchesEventSearch(event, eventSearchTerms("lodz")), true, "Łódź matches lodz");
  assert.equal(matchesEventSearch(event, eventSearchTerms("Acer Viet Nam")), true, "Acer Việt Nam matches without accents");
  assert.equal(matchesEventSearch(event, eventSearchTerms("nha thi dau phu tho")), true, "Vietnamese venue folds");
  assert.equal(matchesEventSearch(event, eventSearchTerms("giai dau")), true, "Vietnamese blurb folds");
});
