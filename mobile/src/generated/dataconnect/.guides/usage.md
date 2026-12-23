# Basic Usage

Always prioritize using a supported framework over using the generated SDK
directly. Supported frameworks simplify the developer experience and help ensure
best practices are followed.





## Advanced Usage
If a user is not using a supported framework, they can use the generated SDK directly.

Here's an example of how to use it with the first 5 operations:

```js
import { upsertMyProfile, recordUserConsent, createMyCard, updateMyCard, blockUser, unblockUser, adminUpsertCardExchange, adminGrantCredits, adminRecordSecondDegreeUnlock, adminUpdatePricingConfig } from '@tagme/dataconnect';


// Operation UpsertMyProfile:  For variables, look at type UpsertMyProfileVars in ../index.d.ts
const { data } = await UpsertMyProfile(dataConnect, upsertMyProfileVars);

// Operation RecordUserConsent:  For variables, look at type RecordUserConsentVars in ../index.d.ts
const { data } = await RecordUserConsent(dataConnect, recordUserConsentVars);

// Operation CreateMyCard:  For variables, look at type CreateMyCardVars in ../index.d.ts
const { data } = await CreateMyCard(dataConnect, createMyCardVars);

// Operation UpdateMyCard:  For variables, look at type UpdateMyCardVars in ../index.d.ts
const { data } = await UpdateMyCard(dataConnect, updateMyCardVars);

// Operation BlockUser:  For variables, look at type BlockUserVars in ../index.d.ts
const { data } = await BlockUser(dataConnect, blockUserVars);

// Operation UnblockUser:  For variables, look at type UnblockUserVars in ../index.d.ts
const { data } = await UnblockUser(dataConnect, unblockUserVars);

// Operation AdminUpsertCardExchange:  For variables, look at type AdminUpsertCardExchangeVars in ../index.d.ts
const { data } = await AdminUpsertCardExchange(dataConnect, adminUpsertCardExchangeVars);

// Operation AdminGrantCredits:  For variables, look at type AdminGrantCreditsVars in ../index.d.ts
const { data } = await AdminGrantCredits(dataConnect, adminGrantCreditsVars);

// Operation AdminRecordSecondDegreeUnlock:  For variables, look at type AdminRecordSecondDegreeUnlockVars in ../index.d.ts
const { data } = await AdminRecordSecondDegreeUnlock(dataConnect, adminRecordSecondDegreeUnlockVars);

// Operation AdminUpdatePricingConfig:  For variables, look at type AdminUpdatePricingConfigVars in ../index.d.ts
const { data } = await AdminUpdatePricingConfig(dataConnect, adminUpdatePricingConfigVars);


```