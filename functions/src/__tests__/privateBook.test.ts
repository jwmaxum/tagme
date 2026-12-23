import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import { Timestamp } from "firebase-admin/firestore";
import { contactKeys, paperCommand, readPaper, sealPaper } from "../privateBook";

const scan = { name:"가상 인물", phone:"010-2222-3333", email:"contact@example.test", company:null };
const paper = (card:Record<string,unknown>) => paperCommand.parse({action:"savePaper", card}).card;

test("paper contacts accept just a name and one contact channel, never membership or privilege fields", () => {
  assert.equal(paper({...scan,email:null}).email, "");
  assert.equal(paper({...scan,phone:null}).phone, "");
  assert.equal(paper(scan).company, "");
  for (const invalid of [
    {...scan,name:" "}, {...scan,email:"invalid"}, {name:"Name",phone:"--"}, {name:"Name"},
    {...scan,verified:true}, {...scan,ownerUid:"another"}, {...scan,source:"member"},
    {...scan,targetUid:"someone"}, {...scan,cardId:"someone"}, {...scan,website:"javascript:void(0)"},
  ]) assert.throws(() => paper(invalid));
});

test("the entire paper card is authenticated against owner and document, with owner-local duplicate keys", t => {
  const prior = process.env.TAGME_CONTACT_ENCRYPTION_KEY;
  process.env.TAGME_CONTACT_ENCRYPTION_KEY = randomBytes(32).toString("hex");
  t.after(() => {
    if (prior === undefined) delete process.env.TAGME_CONTACT_ENCRYPTION_KEY;
    else process.env.TAGME_CONTACT_ENCRYPTION_KEY = prior;
  });
  const card = paper(scan);
  const id = "paper_01234567890123456789";
  const data = sealPaper("alice", id, card);
  assert.deepEqual(Object.keys(data).sort(), ["encryptedContact","encryptionVersion","ownerUid"]);
  const record = {...data,addedAt:Timestamp.fromMillis(123)};
  const saved = readPaper("alice", id, record);
  assert.equal(saved.source, "paper");
  assert.equal(saved.name, scan.name);
  assert.equal(saved.verified, false);
  assert.equal(saved.addedAtMs, 123);
  assert.throws(() => readPaper("bob", id, {...record,ownerUid:"bob"}));
  assert.throws(() => readPaper("alice", "paper_11234567890123456789", record));
  assert.throws(() => readPaper("alice", id, {...record,encryptedContact:"bad",...scan}));
  const normalized = paper({...scan,email:scan.email.toUpperCase(),phone:"０１０ 2222 ٣٣٣٣"});
  assert.deepEqual(contactKeys("alice",card),contactKeys("alice",normalized));
  assert.notDeepEqual(contactKeys("alice",card),contactKeys("bob",normalized));
});
