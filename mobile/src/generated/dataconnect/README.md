# Generated TypeScript README
This README will guide you through the process of using the generated JavaScript SDK package for the connector `tagme-default`. It will also provide examples on how to use your generated SDK to call your Data Connect queries and mutations.

***NOTE:** This README is generated alongside the generated SDK. If you make changes to this file, they will be overwritten when the SDK is regenerated.*

# Table of Contents
- [**Overview**](#generated-javascript-readme)
- [**Accessing the connector**](#accessing-the-connector)
  - [*Connecting to the local Emulator*](#connecting-to-the-local-emulator)
- [**Queries**](#queries)
  - [*GetMyProfile*](#getmyprofile)
  - [*GetMyCards*](#getmycards)
  - [*GetMyBlockedUsers*](#getmyblockedusers)
  - [*GetMyFirstDegreeConnections*](#getmyfirstdegreeconnections)
  - [*GetMyMutualSecondDegreeNetwork*](#getmymutualseconddegreenetwork)
  - [*GetMyCreditHistory*](#getmycredithistory)
  - [*GetAppPricingConfig*](#getapppricingconfig)
  - [*GetMyContactRequests*](#getmycontactrequests)
- [**Mutations**](#mutations)
  - [*UpsertMyProfile*](#upsertmyprofile)
  - [*RecordUserConsent*](#recorduserconsent)
  - [*CreateMyCard*](#createmycard)
  - [*UpdateMyCard*](#updatemycard)
  - [*BlockUser*](#blockuser)
  - [*UnblockUser*](#unblockuser)
  - [*AdminUpsertCardExchange*](#adminupsertcardexchange)
  - [*AdminGrantCredits*](#admingrantcredits)
  - [*AdminRecordSecondDegreeUnlock*](#adminrecordseconddegreeunlock)
  - [*AdminUpdatePricingConfig*](#adminupdatepricingconfig)
  - [*AdminUpsertContactRequest*](#adminupsertcontactrequest)

# Accessing the connector
A connector is a collection of Queries and Mutations. One SDK is generated for each connector - this SDK is generated for the connector `tagme-default`. You can find more information about connectors in the [Data Connect documentation](https://firebase.google.com/docs/data-connect#how-does).

You can use this generated SDK by importing from the package `@tagme/dataconnect` as shown below. Both CommonJS and ESM imports are supported.

You can also follow the instructions from the [Data Connect documentation](https://firebase.google.com/docs/data-connect/web-sdk#set-client).

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig } from '@tagme/dataconnect';

const dataConnect = getDataConnect(connectorConfig);
```

## Connecting to the local Emulator
By default, the connector will connect to the production service.

To connect to the emulator, you can use the following code.
You can also follow the emulator instructions from the [Data Connect documentation](https://firebase.google.com/docs/data-connect/web-sdk#instrument-clients).

```typescript
import { connectDataConnectEmulator, getDataConnect } from 'firebase/data-connect';
import { connectorConfig } from '@tagme/dataconnect';

const dataConnect = getDataConnect(connectorConfig);
connectDataConnectEmulator(dataConnect, 'localhost', 9399);
```

After it's initialized, you can call your Data Connect [queries](#queries) and [mutations](#mutations) from your generated SDK.

# Queries

There are two ways to execute a Data Connect Query using the generated Web SDK:
- Using a Query Reference function, which returns a `QueryRef`
  - The `QueryRef` can be used as an argument to `executeQuery()`, which will execute the Query and return a `QueryPromise`
- Using an action shortcut function, which returns a `QueryPromise`
  - Calling the action shortcut function will execute the Query and return a `QueryPromise`

The following is true for both the action shortcut function and the `QueryRef` function:
- The `QueryPromise` returned will resolve to the result of the Query once it has finished executing
- If the Query accepts arguments, both the action shortcut function and the `QueryRef` function accept a single argument: an object that contains all the required variables (and the optional variables) for the Query
- Both functions can be called with or without passing in a `DataConnect` instance as an argument. If no `DataConnect` argument is passed in, then the generated SDK will call `getDataConnect(connectorConfig)` behind the scenes for you.

Below are examples of how to use the `tagme-default` connector's generated functions to execute each query. You can also follow the examples from the [Data Connect documentation](https://firebase.google.com/docs/data-connect/web-sdk#using-queries).

## GetMyProfile
You can execute the `GetMyProfile` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect/index.d.ts](./index.d.ts):
```typescript
getMyProfile(options?: ExecuteQueryOptions): QueryPromise<GetMyProfileData, undefined>;

interface GetMyProfileRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<GetMyProfileData, undefined>;
}
export const getMyProfileRef: GetMyProfileRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getMyProfile(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<GetMyProfileData, undefined>;

interface GetMyProfileRef {
  ...
  (dc: DataConnect): QueryRef<GetMyProfileData, undefined>;
}
export const getMyProfileRef: GetMyProfileRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getMyProfileRef:
```typescript
const name = getMyProfileRef.operationName;
console.log(name);
```

### Variables
The `GetMyProfile` query has no variables.
### Return Type
Recall that executing the `GetMyProfile` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetMyProfileData`, which is defined in [dataconnect/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetMyProfileData {
  userProfile?: {
    uid: string;
    displayName: string;
    email: string;
    avatarUrl?: string | null;
    allowSecondDegreeUnlock: boolean;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & UserProfile_Key;
  userConsents: ({
    consentType: ConsentType;
    policyVersion: string;
    accepted: boolean;
    acceptedAt: TimestampString;
    revokedAt?: TimestampString | null;
  })[];
  creditWallet?: {
    balance: number;
    updatedAt: TimestampString;
  };
}
```
### Using `GetMyProfile`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getMyProfile } from '@tagme/dataconnect';


// Call the `getMyProfile()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getMyProfile();

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getMyProfile(dataConnect);

console.log(data.userProfile);
console.log(data.userConsents);
console.log(data.creditWallet);

// Or, you can use the `Promise` API.
getMyProfile().then((response) => {
  const data = response.data;
  console.log(data.userProfile);
  console.log(data.userConsents);
  console.log(data.creditWallet);
});
```

### Using `GetMyProfile`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getMyProfileRef } from '@tagme/dataconnect';


// Call the `getMyProfileRef()` function to get a reference to the query.
const ref = getMyProfileRef();

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getMyProfileRef(dataConnect);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.userProfile);
console.log(data.userConsents);
console.log(data.creditWallet);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.userProfile);
  console.log(data.userConsents);
  console.log(data.creditWallet);
});
```

## GetMyCards
You can execute the `GetMyCards` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect/index.d.ts](./index.d.ts):
```typescript
getMyCards(options?: ExecuteQueryOptions): QueryPromise<GetMyCardsData, undefined>;

interface GetMyCardsRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<GetMyCardsData, undefined>;
}
export const getMyCardsRef: GetMyCardsRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getMyCards(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<GetMyCardsData, undefined>;

interface GetMyCardsRef {
  ...
  (dc: DataConnect): QueryRef<GetMyCardsData, undefined>;
}
export const getMyCardsRef: GetMyCardsRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getMyCardsRef:
```typescript
const name = getMyCardsRef.operationName;
console.log(name);
```

### Variables
The `GetMyCards` query has no variables.
### Return Type
Recall that executing the `GetMyCards` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetMyCardsData`, which is defined in [dataconnect/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetMyCardsData {
  userCards: ({
    id: UUIDString;
    ownerId: string;
    name: string;
    title?: string | null;
    department?: string | null;
    company: string;
    phone: string;
    email: string;
    website?: string | null;
    address?: string | null;
    locationTag?: string | null;
    locationLat?: number | null;
    locationLng?: number | null;
    originalImagePath?: string | null;
    qrCardImagePath?: string | null;
    qrSignatureVersion: number;
    isPrimary: boolean;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & UserCard_Key)[];
}
```
### Using `GetMyCards`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getMyCards } from '@tagme/dataconnect';


// Call the `getMyCards()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getMyCards();

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getMyCards(dataConnect);

console.log(data.userCards);

// Or, you can use the `Promise` API.
getMyCards().then((response) => {
  const data = response.data;
  console.log(data.userCards);
});
```

### Using `GetMyCards`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getMyCardsRef } from '@tagme/dataconnect';


// Call the `getMyCardsRef()` function to get a reference to the query.
const ref = getMyCardsRef();

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getMyCardsRef(dataConnect);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.userCards);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.userCards);
});
```

## GetMyBlockedUsers
You can execute the `GetMyBlockedUsers` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect/index.d.ts](./index.d.ts):
```typescript
getMyBlockedUsers(options?: ExecuteQueryOptions): QueryPromise<GetMyBlockedUsersData, undefined>;

interface GetMyBlockedUsersRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<GetMyBlockedUsersData, undefined>;
}
export const getMyBlockedUsersRef: GetMyBlockedUsersRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getMyBlockedUsers(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<GetMyBlockedUsersData, undefined>;

interface GetMyBlockedUsersRef {
  ...
  (dc: DataConnect): QueryRef<GetMyBlockedUsersData, undefined>;
}
export const getMyBlockedUsersRef: GetMyBlockedUsersRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getMyBlockedUsersRef:
```typescript
const name = getMyBlockedUsersRef.operationName;
console.log(name);
```

### Variables
The `GetMyBlockedUsers` query has no variables.
### Return Type
Recall that executing the `GetMyBlockedUsers` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetMyBlockedUsersData`, which is defined in [dataconnect/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetMyBlockedUsersData {
  userBlocks: ({
    blockedUid: string;
    reason?: string | null;
    createdAt: TimestampString;
    blocked: {
      uid: string;
      displayName: string;
    } & UserProfile_Key;
  })[];
}
```
### Using `GetMyBlockedUsers`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getMyBlockedUsers } from '@tagme/dataconnect';


// Call the `getMyBlockedUsers()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getMyBlockedUsers();

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getMyBlockedUsers(dataConnect);

console.log(data.userBlocks);

// Or, you can use the `Promise` API.
getMyBlockedUsers().then((response) => {
  const data = response.data;
  console.log(data.userBlocks);
});
```

### Using `GetMyBlockedUsers`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getMyBlockedUsersRef } from '@tagme/dataconnect';


// Call the `getMyBlockedUsersRef()` function to get a reference to the query.
const ref = getMyBlockedUsersRef();

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getMyBlockedUsersRef(dataConnect);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.userBlocks);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.userBlocks);
});
```

## GetMyFirstDegreeConnections
You can execute the `GetMyFirstDegreeConnections` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect/index.d.ts](./index.d.ts):
```typescript
getMyFirstDegreeConnections(options?: ExecuteQueryOptions): QueryPromise<GetMyFirstDegreeConnectionsData, undefined>;

interface GetMyFirstDegreeConnectionsRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<GetMyFirstDegreeConnectionsData, undefined>;
}
export const getMyFirstDegreeConnectionsRef: GetMyFirstDegreeConnectionsRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getMyFirstDegreeConnections(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<GetMyFirstDegreeConnectionsData, undefined>;

interface GetMyFirstDegreeConnectionsRef {
  ...
  (dc: DataConnect): QueryRef<GetMyFirstDegreeConnectionsData, undefined>;
}
export const getMyFirstDegreeConnectionsRef: GetMyFirstDegreeConnectionsRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getMyFirstDegreeConnectionsRef:
```typescript
const name = getMyFirstDegreeConnectionsRef.operationName;
console.log(name);
```

### Variables
The `GetMyFirstDegreeConnections` query has no variables.
### Return Type
Recall that executing the `GetMyFirstDegreeConnections` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetMyFirstDegreeConnectionsData`, which is defined in [dataconnect/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetMyFirstDegreeConnectionsData {
  connections?: unknown[] | null;
}
```
### Using `GetMyFirstDegreeConnections`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getMyFirstDegreeConnections } from '@tagme/dataconnect';


// Call the `getMyFirstDegreeConnections()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getMyFirstDegreeConnections();

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getMyFirstDegreeConnections(dataConnect);

console.log(data.connections);

// Or, you can use the `Promise` API.
getMyFirstDegreeConnections().then((response) => {
  const data = response.data;
  console.log(data.connections);
});
```

### Using `GetMyFirstDegreeConnections`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getMyFirstDegreeConnectionsRef } from '@tagme/dataconnect';


// Call the `getMyFirstDegreeConnectionsRef()` function to get a reference to the query.
const ref = getMyFirstDegreeConnectionsRef();

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getMyFirstDegreeConnectionsRef(dataConnect);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.connections);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.connections);
});
```

## GetMyMutualSecondDegreeNetwork
You can execute the `GetMyMutualSecondDegreeNetwork` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect/index.d.ts](./index.d.ts):
```typescript
getMyMutualSecondDegreeNetwork(options?: ExecuteQueryOptions): QueryPromise<GetMyMutualSecondDegreeNetworkData, undefined>;

interface GetMyMutualSecondDegreeNetworkRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<GetMyMutualSecondDegreeNetworkData, undefined>;
}
export const getMyMutualSecondDegreeNetworkRef: GetMyMutualSecondDegreeNetworkRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getMyMutualSecondDegreeNetwork(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<GetMyMutualSecondDegreeNetworkData, undefined>;

interface GetMyMutualSecondDegreeNetworkRef {
  ...
  (dc: DataConnect): QueryRef<GetMyMutualSecondDegreeNetworkData, undefined>;
}
export const getMyMutualSecondDegreeNetworkRef: GetMyMutualSecondDegreeNetworkRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getMyMutualSecondDegreeNetworkRef:
```typescript
const name = getMyMutualSecondDegreeNetworkRef.operationName;
console.log(name);
```

### Variables
The `GetMyMutualSecondDegreeNetwork` query has no variables.
### Return Type
Recall that executing the `GetMyMutualSecondDegreeNetwork` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetMyMutualSecondDegreeNetworkData`, which is defined in [dataconnect/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetMyMutualSecondDegreeNetworkData {
  candidates?: unknown[] | null;
}
```
### Using `GetMyMutualSecondDegreeNetwork`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getMyMutualSecondDegreeNetwork } from '@tagme/dataconnect';


// Call the `getMyMutualSecondDegreeNetwork()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getMyMutualSecondDegreeNetwork();

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getMyMutualSecondDegreeNetwork(dataConnect);

console.log(data.candidates);

// Or, you can use the `Promise` API.
getMyMutualSecondDegreeNetwork().then((response) => {
  const data = response.data;
  console.log(data.candidates);
});
```

### Using `GetMyMutualSecondDegreeNetwork`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getMyMutualSecondDegreeNetworkRef } from '@tagme/dataconnect';


// Call the `getMyMutualSecondDegreeNetworkRef()` function to get a reference to the query.
const ref = getMyMutualSecondDegreeNetworkRef();

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getMyMutualSecondDegreeNetworkRef(dataConnect);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.candidates);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.candidates);
});
```

## GetMyCreditHistory
You can execute the `GetMyCreditHistory` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect/index.d.ts](./index.d.ts):
```typescript
getMyCreditHistory(options?: ExecuteQueryOptions): QueryPromise<GetMyCreditHistoryData, undefined>;

interface GetMyCreditHistoryRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<GetMyCreditHistoryData, undefined>;
}
export const getMyCreditHistoryRef: GetMyCreditHistoryRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getMyCreditHistory(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<GetMyCreditHistoryData, undefined>;

interface GetMyCreditHistoryRef {
  ...
  (dc: DataConnect): QueryRef<GetMyCreditHistoryData, undefined>;
}
export const getMyCreditHistoryRef: GetMyCreditHistoryRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getMyCreditHistoryRef:
```typescript
const name = getMyCreditHistoryRef.operationName;
console.log(name);
```

### Variables
The `GetMyCreditHistory` query has no variables.
### Return Type
Recall that executing the `GetMyCreditHistory` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetMyCreditHistoryData`, which is defined in [dataconnect/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetMyCreditHistoryData {
  creditLedgers: ({
    id: UUIDString;
    entryType: LedgerEntryType;
    delta: number;
    balanceAfter: number;
    productId?: string | null;
    storePlatform?: string | null;
    createdAt: TimestampString;
  } & CreditLedger_Key)[];
  secondDegreeUnlocks: ({
    id: UUIDString;
    targetUid: string;
    bridgeUid: string;
    creditsSpent: number;
    unlockedAt: TimestampString;
    targetCard: {
      id: UUIDString;
      name: string;
      company: string;
      title?: string | null;
      phone: string;
      email: string;
    } & UserCard_Key;
  } & SecondDegreeUnlock_Key)[];
}
```
### Using `GetMyCreditHistory`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getMyCreditHistory } from '@tagme/dataconnect';


// Call the `getMyCreditHistory()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getMyCreditHistory();

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getMyCreditHistory(dataConnect);

console.log(data.creditLedgers);
console.log(data.secondDegreeUnlocks);

// Or, you can use the `Promise` API.
getMyCreditHistory().then((response) => {
  const data = response.data;
  console.log(data.creditLedgers);
  console.log(data.secondDegreeUnlocks);
});
```

### Using `GetMyCreditHistory`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getMyCreditHistoryRef } from '@tagme/dataconnect';


// Call the `getMyCreditHistoryRef()` function to get a reference to the query.
const ref = getMyCreditHistoryRef();

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getMyCreditHistoryRef(dataConnect);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.creditLedgers);
console.log(data.secondDegreeUnlocks);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.creditLedgers);
  console.log(data.secondDegreeUnlocks);
});
```

## GetAppPricingConfig
You can execute the `GetAppPricingConfig` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect/index.d.ts](./index.d.ts):
```typescript
getAppPricingConfig(options?: ExecuteQueryOptions): QueryPromise<GetAppPricingConfigData, undefined>;

interface GetAppPricingConfigRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<GetAppPricingConfigData, undefined>;
}
export const getAppPricingConfigRef: GetAppPricingConfigRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getAppPricingConfig(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<GetAppPricingConfigData, undefined>;

interface GetAppPricingConfigRef {
  ...
  (dc: DataConnect): QueryRef<GetAppPricingConfigData, undefined>;
}
export const getAppPricingConfigRef: GetAppPricingConfigRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getAppPricingConfigRef:
```typescript
const name = getAppPricingConfigRef.operationName;
console.log(name);
```

### Variables
The `GetAppPricingConfig` query has no variables.
### Return Type
Recall that executing the `GetAppPricingConfig` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetAppPricingConfigData`, which is defined in [dataconnect/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetAppPricingConfigData {
  appPricingConfig?: {
    configKey: string;
    requestCreditCost: number;
    usdCentsPerCredit: number;
    updatedAt: TimestampString;
  } & AppPricingConfig_Key;
}
```
### Using `GetAppPricingConfig`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getAppPricingConfig } from '@tagme/dataconnect';


// Call the `getAppPricingConfig()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getAppPricingConfig();

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getAppPricingConfig(dataConnect);

console.log(data.appPricingConfig);

// Or, you can use the `Promise` API.
getAppPricingConfig().then((response) => {
  const data = response.data;
  console.log(data.appPricingConfig);
});
```

### Using `GetAppPricingConfig`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getAppPricingConfigRef } from '@tagme/dataconnect';


// Call the `getAppPricingConfigRef()` function to get a reference to the query.
const ref = getAppPricingConfigRef();

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getAppPricingConfigRef(dataConnect);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.appPricingConfig);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.appPricingConfig);
});
```

## GetMyContactRequests
You can execute the `GetMyContactRequests` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect/index.d.ts](./index.d.ts):
```typescript
getMyContactRequests(options?: ExecuteQueryOptions): QueryPromise<GetMyContactRequestsData, undefined>;

interface GetMyContactRequestsRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<GetMyContactRequestsData, undefined>;
}
export const getMyContactRequestsRef: GetMyContactRequestsRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getMyContactRequests(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<GetMyContactRequestsData, undefined>;

interface GetMyContactRequestsRef {
  ...
  (dc: DataConnect): QueryRef<GetMyContactRequestsData, undefined>;
}
export const getMyContactRequestsRef: GetMyContactRequestsRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getMyContactRequestsRef:
```typescript
const name = getMyContactRequestsRef.operationName;
console.log(name);
```

### Variables
The `GetMyContactRequests` query has no variables.
### Return Type
Recall that executing the `GetMyContactRequests` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetMyContactRequestsData`, which is defined in [dataconnect/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetMyContactRequestsData {
  sent: ({
    id: UUIDString;
    targetUid: string;
    bridgeUid: string;
    targetCardId: UUIDString;
    status: ContactRequestStatus;
    creditsCharged: number;
    message?: string | null;
    requestedAt: TimestampString;
    respondedAt?: TimestampString | null;
  })[];
  received: ({
    id: UUIDString;
    requesterUid: string;
    bridgeUid: string;
    requesterCardId?: UUIDString | null;
    targetCardId: UUIDString;
    status: ContactRequestStatus;
    creditsCharged: number;
    message?: string | null;
    requestedAt: TimestampString;
    respondedAt?: TimestampString | null;
  })[];
}
```
### Using `GetMyContactRequests`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getMyContactRequests } from '@tagme/dataconnect';


// Call the `getMyContactRequests()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getMyContactRequests();

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getMyContactRequests(dataConnect);

console.log(data.sent);
console.log(data.received);

// Or, you can use the `Promise` API.
getMyContactRequests().then((response) => {
  const data = response.data;
  console.log(data.sent);
  console.log(data.received);
});
```

### Using `GetMyContactRequests`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getMyContactRequestsRef } from '@tagme/dataconnect';


// Call the `getMyContactRequestsRef()` function to get a reference to the query.
const ref = getMyContactRequestsRef();

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getMyContactRequestsRef(dataConnect);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.sent);
console.log(data.received);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.sent);
  console.log(data.received);
});
```

# Mutations

There are two ways to execute a Data Connect Mutation using the generated Web SDK:
- Using a Mutation Reference function, which returns a `MutationRef`
  - The `MutationRef` can be used as an argument to `executeMutation()`, which will execute the Mutation and return a `MutationPromise`
- Using an action shortcut function, which returns a `MutationPromise`
  - Calling the action shortcut function will execute the Mutation and return a `MutationPromise`

The following is true for both the action shortcut function and the `MutationRef` function:
- The `MutationPromise` returned will resolve to the result of the Mutation once it has finished executing
- If the Mutation accepts arguments, both the action shortcut function and the `MutationRef` function accept a single argument: an object that contains all the required variables (and the optional variables) for the Mutation
- Both functions can be called with or without passing in a `DataConnect` instance as an argument. If no `DataConnect` argument is passed in, then the generated SDK will call `getDataConnect(connectorConfig)` behind the scenes for you.

Below are examples of how to use the `tagme-default` connector's generated functions to execute each mutation. You can also follow the examples from the [Data Connect documentation](https://firebase.google.com/docs/data-connect/web-sdk#using-mutations).

## UpsertMyProfile
You can execute the `UpsertMyProfile` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect/index.d.ts](./index.d.ts):
```typescript
upsertMyProfile(vars: UpsertMyProfileVariables): MutationPromise<UpsertMyProfileData, UpsertMyProfileVariables>;

interface UpsertMyProfileRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpsertMyProfileVariables): MutationRef<UpsertMyProfileData, UpsertMyProfileVariables>;
}
export const upsertMyProfileRef: UpsertMyProfileRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
upsertMyProfile(dc: DataConnect, vars: UpsertMyProfileVariables): MutationPromise<UpsertMyProfileData, UpsertMyProfileVariables>;

interface UpsertMyProfileRef {
  ...
  (dc: DataConnect, vars: UpsertMyProfileVariables): MutationRef<UpsertMyProfileData, UpsertMyProfileVariables>;
}
export const upsertMyProfileRef: UpsertMyProfileRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the upsertMyProfileRef:
```typescript
const name = upsertMyProfileRef.operationName;
console.log(name);
```

### Variables
The `UpsertMyProfile` mutation requires an argument of type `UpsertMyProfileVariables`, which is defined in [dataconnect/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UpsertMyProfileVariables {
  displayName: string;
  email: string;
  avatarUrl?: string | null;
  allowSecondDegreeUnlock: boolean;
}
```
### Return Type
Recall that executing the `UpsertMyProfile` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UpsertMyProfileData`, which is defined in [dataconnect/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UpsertMyProfileData {
  userProfile_upsert: UserProfile_Key;
}
```
### Using `UpsertMyProfile`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, upsertMyProfile, UpsertMyProfileVariables } from '@tagme/dataconnect';

// The `UpsertMyProfile` mutation requires an argument of type `UpsertMyProfileVariables`:
const upsertMyProfileVars: UpsertMyProfileVariables = {
  displayName: ..., 
  email: ..., 
  avatarUrl: ..., // optional
  allowSecondDegreeUnlock: ..., 
};

// Call the `upsertMyProfile()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await upsertMyProfile(upsertMyProfileVars);
// Variables can be defined inline as well.
const { data } = await upsertMyProfile({ displayName: ..., email: ..., avatarUrl: ..., allowSecondDegreeUnlock: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await upsertMyProfile(dataConnect, upsertMyProfileVars);

console.log(data.userProfile_upsert);

// Or, you can use the `Promise` API.
upsertMyProfile(upsertMyProfileVars).then((response) => {
  const data = response.data;
  console.log(data.userProfile_upsert);
});
```

### Using `UpsertMyProfile`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, upsertMyProfileRef, UpsertMyProfileVariables } from '@tagme/dataconnect';

// The `UpsertMyProfile` mutation requires an argument of type `UpsertMyProfileVariables`:
const upsertMyProfileVars: UpsertMyProfileVariables = {
  displayName: ..., 
  email: ..., 
  avatarUrl: ..., // optional
  allowSecondDegreeUnlock: ..., 
};

// Call the `upsertMyProfileRef()` function to get a reference to the mutation.
const ref = upsertMyProfileRef(upsertMyProfileVars);
// Variables can be defined inline as well.
const ref = upsertMyProfileRef({ displayName: ..., email: ..., avatarUrl: ..., allowSecondDegreeUnlock: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = upsertMyProfileRef(dataConnect, upsertMyProfileVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.userProfile_upsert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.userProfile_upsert);
});
```

## RecordUserConsent
You can execute the `RecordUserConsent` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect/index.d.ts](./index.d.ts):
```typescript
recordUserConsent(vars: RecordUserConsentVariables): MutationPromise<RecordUserConsentData, RecordUserConsentVariables>;

interface RecordUserConsentRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: RecordUserConsentVariables): MutationRef<RecordUserConsentData, RecordUserConsentVariables>;
}
export const recordUserConsentRef: RecordUserConsentRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
recordUserConsent(dc: DataConnect, vars: RecordUserConsentVariables): MutationPromise<RecordUserConsentData, RecordUserConsentVariables>;

interface RecordUserConsentRef {
  ...
  (dc: DataConnect, vars: RecordUserConsentVariables): MutationRef<RecordUserConsentData, RecordUserConsentVariables>;
}
export const recordUserConsentRef: RecordUserConsentRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the recordUserConsentRef:
```typescript
const name = recordUserConsentRef.operationName;
console.log(name);
```

### Variables
The `RecordUserConsent` mutation requires an argument of type `RecordUserConsentVariables`, which is defined in [dataconnect/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface RecordUserConsentVariables {
  consentType: ConsentType;
  policyVersion: string;
  accepted: boolean;
}
```
### Return Type
Recall that executing the `RecordUserConsent` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `RecordUserConsentData`, which is defined in [dataconnect/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface RecordUserConsentData {
  userConsent_upsert: UserConsent_Key;
}
```
### Using `RecordUserConsent`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, recordUserConsent, RecordUserConsentVariables } from '@tagme/dataconnect';

// The `RecordUserConsent` mutation requires an argument of type `RecordUserConsentVariables`:
const recordUserConsentVars: RecordUserConsentVariables = {
  consentType: ..., 
  policyVersion: ..., 
  accepted: ..., 
};

// Call the `recordUserConsent()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await recordUserConsent(recordUserConsentVars);
// Variables can be defined inline as well.
const { data } = await recordUserConsent({ consentType: ..., policyVersion: ..., accepted: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await recordUserConsent(dataConnect, recordUserConsentVars);

console.log(data.userConsent_upsert);

// Or, you can use the `Promise` API.
recordUserConsent(recordUserConsentVars).then((response) => {
  const data = response.data;
  console.log(data.userConsent_upsert);
});
```

### Using `RecordUserConsent`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, recordUserConsentRef, RecordUserConsentVariables } from '@tagme/dataconnect';

// The `RecordUserConsent` mutation requires an argument of type `RecordUserConsentVariables`:
const recordUserConsentVars: RecordUserConsentVariables = {
  consentType: ..., 
  policyVersion: ..., 
  accepted: ..., 
};

// Call the `recordUserConsentRef()` function to get a reference to the mutation.
const ref = recordUserConsentRef(recordUserConsentVars);
// Variables can be defined inline as well.
const ref = recordUserConsentRef({ consentType: ..., policyVersion: ..., accepted: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = recordUserConsentRef(dataConnect, recordUserConsentVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.userConsent_upsert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.userConsent_upsert);
});
```

## CreateMyCard
You can execute the `CreateMyCard` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect/index.d.ts](./index.d.ts):
```typescript
createMyCard(vars: CreateMyCardVariables): MutationPromise<CreateMyCardData, CreateMyCardVariables>;

interface CreateMyCardRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateMyCardVariables): MutationRef<CreateMyCardData, CreateMyCardVariables>;
}
export const createMyCardRef: CreateMyCardRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createMyCard(dc: DataConnect, vars: CreateMyCardVariables): MutationPromise<CreateMyCardData, CreateMyCardVariables>;

interface CreateMyCardRef {
  ...
  (dc: DataConnect, vars: CreateMyCardVariables): MutationRef<CreateMyCardData, CreateMyCardVariables>;
}
export const createMyCardRef: CreateMyCardRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createMyCardRef:
```typescript
const name = createMyCardRef.operationName;
console.log(name);
```

### Variables
The `CreateMyCard` mutation requires an argument of type `CreateMyCardVariables`, which is defined in [dataconnect/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateMyCardVariables {
  name: string;
  title?: string | null;
  department?: string | null;
  company: string;
  phone: string;
  email: string;
  website?: string | null;
  address?: string | null;
  locationTag?: string | null;
  locationLat?: number | null;
  locationLng?: number | null;
  originalImagePath?: string | null;
  qrCardImagePath?: string | null;
  isPrimary: boolean;
}
```
### Return Type
Recall that executing the `CreateMyCard` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateMyCardData`, which is defined in [dataconnect/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateMyCardData {
  userCard_insert: UserCard_Key;
}
```
### Using `CreateMyCard`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createMyCard, CreateMyCardVariables } from '@tagme/dataconnect';

// The `CreateMyCard` mutation requires an argument of type `CreateMyCardVariables`:
const createMyCardVars: CreateMyCardVariables = {
  name: ..., 
  title: ..., // optional
  department: ..., // optional
  company: ..., 
  phone: ..., 
  email: ..., 
  website: ..., // optional
  address: ..., // optional
  locationTag: ..., // optional
  locationLat: ..., // optional
  locationLng: ..., // optional
  originalImagePath: ..., // optional
  qrCardImagePath: ..., // optional
  isPrimary: ..., 
};

// Call the `createMyCard()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createMyCard(createMyCardVars);
// Variables can be defined inline as well.
const { data } = await createMyCard({ name: ..., title: ..., department: ..., company: ..., phone: ..., email: ..., website: ..., address: ..., locationTag: ..., locationLat: ..., locationLng: ..., originalImagePath: ..., qrCardImagePath: ..., isPrimary: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createMyCard(dataConnect, createMyCardVars);

console.log(data.userCard_insert);

// Or, you can use the `Promise` API.
createMyCard(createMyCardVars).then((response) => {
  const data = response.data;
  console.log(data.userCard_insert);
});
```

### Using `CreateMyCard`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createMyCardRef, CreateMyCardVariables } from '@tagme/dataconnect';

// The `CreateMyCard` mutation requires an argument of type `CreateMyCardVariables`:
const createMyCardVars: CreateMyCardVariables = {
  name: ..., 
  title: ..., // optional
  department: ..., // optional
  company: ..., 
  phone: ..., 
  email: ..., 
  website: ..., // optional
  address: ..., // optional
  locationTag: ..., // optional
  locationLat: ..., // optional
  locationLng: ..., // optional
  originalImagePath: ..., // optional
  qrCardImagePath: ..., // optional
  isPrimary: ..., 
};

// Call the `createMyCardRef()` function to get a reference to the mutation.
const ref = createMyCardRef(createMyCardVars);
// Variables can be defined inline as well.
const ref = createMyCardRef({ name: ..., title: ..., department: ..., company: ..., phone: ..., email: ..., website: ..., address: ..., locationTag: ..., locationLat: ..., locationLng: ..., originalImagePath: ..., qrCardImagePath: ..., isPrimary: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createMyCardRef(dataConnect, createMyCardVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.userCard_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.userCard_insert);
});
```

## UpdateMyCard
You can execute the `UpdateMyCard` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect/index.d.ts](./index.d.ts):
```typescript
updateMyCard(vars: UpdateMyCardVariables): MutationPromise<UpdateMyCardData, UpdateMyCardVariables>;

interface UpdateMyCardRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateMyCardVariables): MutationRef<UpdateMyCardData, UpdateMyCardVariables>;
}
export const updateMyCardRef: UpdateMyCardRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
updateMyCard(dc: DataConnect, vars: UpdateMyCardVariables): MutationPromise<UpdateMyCardData, UpdateMyCardVariables>;

interface UpdateMyCardRef {
  ...
  (dc: DataConnect, vars: UpdateMyCardVariables): MutationRef<UpdateMyCardData, UpdateMyCardVariables>;
}
export const updateMyCardRef: UpdateMyCardRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the updateMyCardRef:
```typescript
const name = updateMyCardRef.operationName;
console.log(name);
```

### Variables
The `UpdateMyCard` mutation requires an argument of type `UpdateMyCardVariables`, which is defined in [dataconnect/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UpdateMyCardVariables {
  id: UUIDString;
  name?: string | null;
  title?: string | null;
  department?: string | null;
  company?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  address?: string | null;
  locationTag?: string | null;
  locationLat?: number | null;
  locationLng?: number | null;
  qrCardImagePath?: string | null;
}
```
### Return Type
Recall that executing the `UpdateMyCard` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UpdateMyCardData`, which is defined in [dataconnect/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UpdateMyCardData {
  userCard_update?: UserCard_Key | null;
}
```
### Using `UpdateMyCard`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, updateMyCard, UpdateMyCardVariables } from '@tagme/dataconnect';

// The `UpdateMyCard` mutation requires an argument of type `UpdateMyCardVariables`:
const updateMyCardVars: UpdateMyCardVariables = {
  id: ..., 
  name: ..., // optional
  title: ..., // optional
  department: ..., // optional
  company: ..., // optional
  phone: ..., // optional
  email: ..., // optional
  website: ..., // optional
  address: ..., // optional
  locationTag: ..., // optional
  locationLat: ..., // optional
  locationLng: ..., // optional
  qrCardImagePath: ..., // optional
};

// Call the `updateMyCard()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await updateMyCard(updateMyCardVars);
// Variables can be defined inline as well.
const { data } = await updateMyCard({ id: ..., name: ..., title: ..., department: ..., company: ..., phone: ..., email: ..., website: ..., address: ..., locationTag: ..., locationLat: ..., locationLng: ..., qrCardImagePath: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await updateMyCard(dataConnect, updateMyCardVars);

console.log(data.userCard_update);

// Or, you can use the `Promise` API.
updateMyCard(updateMyCardVars).then((response) => {
  const data = response.data;
  console.log(data.userCard_update);
});
```

### Using `UpdateMyCard`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, updateMyCardRef, UpdateMyCardVariables } from '@tagme/dataconnect';

// The `UpdateMyCard` mutation requires an argument of type `UpdateMyCardVariables`:
const updateMyCardVars: UpdateMyCardVariables = {
  id: ..., 
  name: ..., // optional
  title: ..., // optional
  department: ..., // optional
  company: ..., // optional
  phone: ..., // optional
  email: ..., // optional
  website: ..., // optional
  address: ..., // optional
  locationTag: ..., // optional
  locationLat: ..., // optional
  locationLng: ..., // optional
  qrCardImagePath: ..., // optional
};

// Call the `updateMyCardRef()` function to get a reference to the mutation.
const ref = updateMyCardRef(updateMyCardVars);
// Variables can be defined inline as well.
const ref = updateMyCardRef({ id: ..., name: ..., title: ..., department: ..., company: ..., phone: ..., email: ..., website: ..., address: ..., locationTag: ..., locationLat: ..., locationLng: ..., qrCardImagePath: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = updateMyCardRef(dataConnect, updateMyCardVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.userCard_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.userCard_update);
});
```

## BlockUser
You can execute the `BlockUser` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect/index.d.ts](./index.d.ts):
```typescript
blockUser(vars: BlockUserVariables): MutationPromise<BlockUserData, BlockUserVariables>;

interface BlockUserRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: BlockUserVariables): MutationRef<BlockUserData, BlockUserVariables>;
}
export const blockUserRef: BlockUserRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
blockUser(dc: DataConnect, vars: BlockUserVariables): MutationPromise<BlockUserData, BlockUserVariables>;

interface BlockUserRef {
  ...
  (dc: DataConnect, vars: BlockUserVariables): MutationRef<BlockUserData, BlockUserVariables>;
}
export const blockUserRef: BlockUserRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the blockUserRef:
```typescript
const name = blockUserRef.operationName;
console.log(name);
```

### Variables
The `BlockUser` mutation requires an argument of type `BlockUserVariables`, which is defined in [dataconnect/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface BlockUserVariables {
  blockedUid: string;
  reason?: string | null;
}
```
### Return Type
Recall that executing the `BlockUser` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `BlockUserData`, which is defined in [dataconnect/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface BlockUserData {
  userBlock_upsert: UserBlock_Key;
}
```
### Using `BlockUser`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, blockUser, BlockUserVariables } from '@tagme/dataconnect';

// The `BlockUser` mutation requires an argument of type `BlockUserVariables`:
const blockUserVars: BlockUserVariables = {
  blockedUid: ..., 
  reason: ..., // optional
};

// Call the `blockUser()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await blockUser(blockUserVars);
// Variables can be defined inline as well.
const { data } = await blockUser({ blockedUid: ..., reason: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await blockUser(dataConnect, blockUserVars);

console.log(data.userBlock_upsert);

// Or, you can use the `Promise` API.
blockUser(blockUserVars).then((response) => {
  const data = response.data;
  console.log(data.userBlock_upsert);
});
```

### Using `BlockUser`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, blockUserRef, BlockUserVariables } from '@tagme/dataconnect';

// The `BlockUser` mutation requires an argument of type `BlockUserVariables`:
const blockUserVars: BlockUserVariables = {
  blockedUid: ..., 
  reason: ..., // optional
};

// Call the `blockUserRef()` function to get a reference to the mutation.
const ref = blockUserRef(blockUserVars);
// Variables can be defined inline as well.
const ref = blockUserRef({ blockedUid: ..., reason: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = blockUserRef(dataConnect, blockUserVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.userBlock_upsert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.userBlock_upsert);
});
```

## UnblockUser
You can execute the `UnblockUser` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect/index.d.ts](./index.d.ts):
```typescript
unblockUser(vars: UnblockUserVariables): MutationPromise<UnblockUserData, UnblockUserVariables>;

interface UnblockUserRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: UnblockUserVariables): MutationRef<UnblockUserData, UnblockUserVariables>;
}
export const unblockUserRef: UnblockUserRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
unblockUser(dc: DataConnect, vars: UnblockUserVariables): MutationPromise<UnblockUserData, UnblockUserVariables>;

interface UnblockUserRef {
  ...
  (dc: DataConnect, vars: UnblockUserVariables): MutationRef<UnblockUserData, UnblockUserVariables>;
}
export const unblockUserRef: UnblockUserRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the unblockUserRef:
```typescript
const name = unblockUserRef.operationName;
console.log(name);
```

### Variables
The `UnblockUser` mutation requires an argument of type `UnblockUserVariables`, which is defined in [dataconnect/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UnblockUserVariables {
  blockedUid: string;
}
```
### Return Type
Recall that executing the `UnblockUser` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UnblockUserData`, which is defined in [dataconnect/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UnblockUserData {
  userBlock_delete?: UserBlock_Key | null;
}
```
### Using `UnblockUser`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, unblockUser, UnblockUserVariables } from '@tagme/dataconnect';

// The `UnblockUser` mutation requires an argument of type `UnblockUserVariables`:
const unblockUserVars: UnblockUserVariables = {
  blockedUid: ..., 
};

// Call the `unblockUser()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await unblockUser(unblockUserVars);
// Variables can be defined inline as well.
const { data } = await unblockUser({ blockedUid: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await unblockUser(dataConnect, unblockUserVars);

console.log(data.userBlock_delete);

// Or, you can use the `Promise` API.
unblockUser(unblockUserVars).then((response) => {
  const data = response.data;
  console.log(data.userBlock_delete);
});
```

### Using `UnblockUser`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, unblockUserRef, UnblockUserVariables } from '@tagme/dataconnect';

// The `UnblockUser` mutation requires an argument of type `UnblockUserVariables`:
const unblockUserVars: UnblockUserVariables = {
  blockedUid: ..., 
};

// Call the `unblockUserRef()` function to get a reference to the mutation.
const ref = unblockUserRef(unblockUserVars);
// Variables can be defined inline as well.
const ref = unblockUserRef({ blockedUid: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = unblockUserRef(dataConnect, unblockUserVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.userBlock_delete);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.userBlock_delete);
});
```

## AdminUpsertCardExchange
You can execute the `AdminUpsertCardExchange` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect/index.d.ts](./index.d.ts):
```typescript
adminUpsertCardExchange(vars: AdminUpsertCardExchangeVariables): MutationPromise<AdminUpsertCardExchangeData, AdminUpsertCardExchangeVariables>;

interface AdminUpsertCardExchangeRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminUpsertCardExchangeVariables): MutationRef<AdminUpsertCardExchangeData, AdminUpsertCardExchangeVariables>;
}
export const adminUpsertCardExchangeRef: AdminUpsertCardExchangeRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
adminUpsertCardExchange(dc: DataConnect, vars: AdminUpsertCardExchangeVariables): MutationPromise<AdminUpsertCardExchangeData, AdminUpsertCardExchangeVariables>;

interface AdminUpsertCardExchangeRef {
  ...
  (dc: DataConnect, vars: AdminUpsertCardExchangeVariables): MutationRef<AdminUpsertCardExchangeData, AdminUpsertCardExchangeVariables>;
}
export const adminUpsertCardExchangeRef: AdminUpsertCardExchangeRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the adminUpsertCardExchangeRef:
```typescript
const name = adminUpsertCardExchangeRef.operationName;
console.log(name);
```

### Variables
The `AdminUpsertCardExchange` mutation requires an argument of type `AdminUpsertCardExchangeVariables`, which is defined in [dataconnect/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface AdminUpsertCardExchangeVariables {
  userAUid: string;
  userBUid: string;
  aCardId?: UUIDString | null;
  bCardId?: UUIDString | null;
  aTaggedB: boolean;
  bTaggedA: boolean;
  status: ExchangeStatus;
  locationTag?: string | null;
  metLat?: number | null;
  metLng?: number | null;
}
```
### Return Type
Recall that executing the `AdminUpsertCardExchange` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `AdminUpsertCardExchangeData`, which is defined in [dataconnect/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface AdminUpsertCardExchangeData {
  cardExchange_upsert: CardExchange_Key;
}
```
### Using `AdminUpsertCardExchange`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, adminUpsertCardExchange, AdminUpsertCardExchangeVariables } from '@tagme/dataconnect';

// The `AdminUpsertCardExchange` mutation requires an argument of type `AdminUpsertCardExchangeVariables`:
const adminUpsertCardExchangeVars: AdminUpsertCardExchangeVariables = {
  userAUid: ..., 
  userBUid: ..., 
  aCardId: ..., // optional
  bCardId: ..., // optional
  aTaggedB: ..., 
  bTaggedA: ..., 
  status: ..., 
  locationTag: ..., // optional
  metLat: ..., // optional
  metLng: ..., // optional
};

// Call the `adminUpsertCardExchange()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await adminUpsertCardExchange(adminUpsertCardExchangeVars);
// Variables can be defined inline as well.
const { data } = await adminUpsertCardExchange({ userAUid: ..., userBUid: ..., aCardId: ..., bCardId: ..., aTaggedB: ..., bTaggedA: ..., status: ..., locationTag: ..., metLat: ..., metLng: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await adminUpsertCardExchange(dataConnect, adminUpsertCardExchangeVars);

console.log(data.cardExchange_upsert);

// Or, you can use the `Promise` API.
adminUpsertCardExchange(adminUpsertCardExchangeVars).then((response) => {
  const data = response.data;
  console.log(data.cardExchange_upsert);
});
```

### Using `AdminUpsertCardExchange`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, adminUpsertCardExchangeRef, AdminUpsertCardExchangeVariables } from '@tagme/dataconnect';

// The `AdminUpsertCardExchange` mutation requires an argument of type `AdminUpsertCardExchangeVariables`:
const adminUpsertCardExchangeVars: AdminUpsertCardExchangeVariables = {
  userAUid: ..., 
  userBUid: ..., 
  aCardId: ..., // optional
  bCardId: ..., // optional
  aTaggedB: ..., 
  bTaggedA: ..., 
  status: ..., 
  locationTag: ..., // optional
  metLat: ..., // optional
  metLng: ..., // optional
};

// Call the `adminUpsertCardExchangeRef()` function to get a reference to the mutation.
const ref = adminUpsertCardExchangeRef(adminUpsertCardExchangeVars);
// Variables can be defined inline as well.
const ref = adminUpsertCardExchangeRef({ userAUid: ..., userBUid: ..., aCardId: ..., bCardId: ..., aTaggedB: ..., bTaggedA: ..., status: ..., locationTag: ..., metLat: ..., metLng: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = adminUpsertCardExchangeRef(dataConnect, adminUpsertCardExchangeVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.cardExchange_upsert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.cardExchange_upsert);
});
```

## AdminGrantCredits
You can execute the `AdminGrantCredits` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect/index.d.ts](./index.d.ts):
```typescript
adminGrantCredits(vars: AdminGrantCreditsVariables): MutationPromise<AdminGrantCreditsData, AdminGrantCreditsVariables>;

interface AdminGrantCreditsRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminGrantCreditsVariables): MutationRef<AdminGrantCreditsData, AdminGrantCreditsVariables>;
}
export const adminGrantCreditsRef: AdminGrantCreditsRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
adminGrantCredits(dc: DataConnect, vars: AdminGrantCreditsVariables): MutationPromise<AdminGrantCreditsData, AdminGrantCreditsVariables>;

interface AdminGrantCreditsRef {
  ...
  (dc: DataConnect, vars: AdminGrantCreditsVariables): MutationRef<AdminGrantCreditsData, AdminGrantCreditsVariables>;
}
export const adminGrantCreditsRef: AdminGrantCreditsRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the adminGrantCreditsRef:
```typescript
const name = adminGrantCreditsRef.operationName;
console.log(name);
```

### Variables
The `AdminGrantCredits` mutation requires an argument of type `AdminGrantCreditsVariables`, which is defined in [dataconnect/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface AdminGrantCreditsVariables {
  userUid: string;
  delta: number;
  balanceAfter: number;
  idempotencyKey: string;
  storePlatform: string;
  storeTransactionId: string;
  productId: string;
}
```
### Return Type
Recall that executing the `AdminGrantCredits` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `AdminGrantCreditsData`, which is defined in [dataconnect/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface AdminGrantCreditsData {
  creditWallet_upsert: CreditWallet_Key;
  creditLedger_insert: CreditLedger_Key;
}
```
### Using `AdminGrantCredits`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, adminGrantCredits, AdminGrantCreditsVariables } from '@tagme/dataconnect';

// The `AdminGrantCredits` mutation requires an argument of type `AdminGrantCreditsVariables`:
const adminGrantCreditsVars: AdminGrantCreditsVariables = {
  userUid: ..., 
  delta: ..., 
  balanceAfter: ..., 
  idempotencyKey: ..., 
  storePlatform: ..., 
  storeTransactionId: ..., 
  productId: ..., 
};

// Call the `adminGrantCredits()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await adminGrantCredits(adminGrantCreditsVars);
// Variables can be defined inline as well.
const { data } = await adminGrantCredits({ userUid: ..., delta: ..., balanceAfter: ..., idempotencyKey: ..., storePlatform: ..., storeTransactionId: ..., productId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await adminGrantCredits(dataConnect, adminGrantCreditsVars);

console.log(data.creditWallet_upsert);
console.log(data.creditLedger_insert);

// Or, you can use the `Promise` API.
adminGrantCredits(adminGrantCreditsVars).then((response) => {
  const data = response.data;
  console.log(data.creditWallet_upsert);
  console.log(data.creditLedger_insert);
});
```

### Using `AdminGrantCredits`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, adminGrantCreditsRef, AdminGrantCreditsVariables } from '@tagme/dataconnect';

// The `AdminGrantCredits` mutation requires an argument of type `AdminGrantCreditsVariables`:
const adminGrantCreditsVars: AdminGrantCreditsVariables = {
  userUid: ..., 
  delta: ..., 
  balanceAfter: ..., 
  idempotencyKey: ..., 
  storePlatform: ..., 
  storeTransactionId: ..., 
  productId: ..., 
};

// Call the `adminGrantCreditsRef()` function to get a reference to the mutation.
const ref = adminGrantCreditsRef(adminGrantCreditsVars);
// Variables can be defined inline as well.
const ref = adminGrantCreditsRef({ userUid: ..., delta: ..., balanceAfter: ..., idempotencyKey: ..., storePlatform: ..., storeTransactionId: ..., productId: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = adminGrantCreditsRef(dataConnect, adminGrantCreditsVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.creditWallet_upsert);
console.log(data.creditLedger_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.creditWallet_upsert);
  console.log(data.creditLedger_insert);
});
```

## AdminRecordSecondDegreeUnlock
You can execute the `AdminRecordSecondDegreeUnlock` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect/index.d.ts](./index.d.ts):
```typescript
adminRecordSecondDegreeUnlock(vars: AdminRecordSecondDegreeUnlockVariables): MutationPromise<AdminRecordSecondDegreeUnlockData, AdminRecordSecondDegreeUnlockVariables>;

interface AdminRecordSecondDegreeUnlockRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminRecordSecondDegreeUnlockVariables): MutationRef<AdminRecordSecondDegreeUnlockData, AdminRecordSecondDegreeUnlockVariables>;
}
export const adminRecordSecondDegreeUnlockRef: AdminRecordSecondDegreeUnlockRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
adminRecordSecondDegreeUnlock(dc: DataConnect, vars: AdminRecordSecondDegreeUnlockVariables): MutationPromise<AdminRecordSecondDegreeUnlockData, AdminRecordSecondDegreeUnlockVariables>;

interface AdminRecordSecondDegreeUnlockRef {
  ...
  (dc: DataConnect, vars: AdminRecordSecondDegreeUnlockVariables): MutationRef<AdminRecordSecondDegreeUnlockData, AdminRecordSecondDegreeUnlockVariables>;
}
export const adminRecordSecondDegreeUnlockRef: AdminRecordSecondDegreeUnlockRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the adminRecordSecondDegreeUnlockRef:
```typescript
const name = adminRecordSecondDegreeUnlockRef.operationName;
console.log(name);
```

### Variables
The `AdminRecordSecondDegreeUnlock` mutation requires an argument of type `AdminRecordSecondDegreeUnlockVariables`, which is defined in [dataconnect/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface AdminRecordSecondDegreeUnlockVariables {
  requesterUid: string;
  targetUid: string;
  bridgeUid: string;
  targetCardId: UUIDString;
  creditsSpent: number;
  balanceAfter: number;
  idempotencyKey: string;
}
```
### Return Type
Recall that executing the `AdminRecordSecondDegreeUnlock` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `AdminRecordSecondDegreeUnlockData`, which is defined in [dataconnect/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface AdminRecordSecondDegreeUnlockData {
  creditWallet_update?: CreditWallet_Key | null;
  secondDegreeUnlock_insert: SecondDegreeUnlock_Key;
  creditLedger_insert: CreditLedger_Key;
}
```
### Using `AdminRecordSecondDegreeUnlock`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, adminRecordSecondDegreeUnlock, AdminRecordSecondDegreeUnlockVariables } from '@tagme/dataconnect';

// The `AdminRecordSecondDegreeUnlock` mutation requires an argument of type `AdminRecordSecondDegreeUnlockVariables`:
const adminRecordSecondDegreeUnlockVars: AdminRecordSecondDegreeUnlockVariables = {
  requesterUid: ..., 
  targetUid: ..., 
  bridgeUid: ..., 
  targetCardId: ..., 
  creditsSpent: ..., 
  balanceAfter: ..., 
  idempotencyKey: ..., 
};

// Call the `adminRecordSecondDegreeUnlock()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await adminRecordSecondDegreeUnlock(adminRecordSecondDegreeUnlockVars);
// Variables can be defined inline as well.
const { data } = await adminRecordSecondDegreeUnlock({ requesterUid: ..., targetUid: ..., bridgeUid: ..., targetCardId: ..., creditsSpent: ..., balanceAfter: ..., idempotencyKey: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await adminRecordSecondDegreeUnlock(dataConnect, adminRecordSecondDegreeUnlockVars);

console.log(data.creditWallet_update);
console.log(data.secondDegreeUnlock_insert);
console.log(data.creditLedger_insert);

// Or, you can use the `Promise` API.
adminRecordSecondDegreeUnlock(adminRecordSecondDegreeUnlockVars).then((response) => {
  const data = response.data;
  console.log(data.creditWallet_update);
  console.log(data.secondDegreeUnlock_insert);
  console.log(data.creditLedger_insert);
});
```

### Using `AdminRecordSecondDegreeUnlock`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, adminRecordSecondDegreeUnlockRef, AdminRecordSecondDegreeUnlockVariables } from '@tagme/dataconnect';

// The `AdminRecordSecondDegreeUnlock` mutation requires an argument of type `AdminRecordSecondDegreeUnlockVariables`:
const adminRecordSecondDegreeUnlockVars: AdminRecordSecondDegreeUnlockVariables = {
  requesterUid: ..., 
  targetUid: ..., 
  bridgeUid: ..., 
  targetCardId: ..., 
  creditsSpent: ..., 
  balanceAfter: ..., 
  idempotencyKey: ..., 
};

// Call the `adminRecordSecondDegreeUnlockRef()` function to get a reference to the mutation.
const ref = adminRecordSecondDegreeUnlockRef(adminRecordSecondDegreeUnlockVars);
// Variables can be defined inline as well.
const ref = adminRecordSecondDegreeUnlockRef({ requesterUid: ..., targetUid: ..., bridgeUid: ..., targetCardId: ..., creditsSpent: ..., balanceAfter: ..., idempotencyKey: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = adminRecordSecondDegreeUnlockRef(dataConnect, adminRecordSecondDegreeUnlockVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.creditWallet_update);
console.log(data.secondDegreeUnlock_insert);
console.log(data.creditLedger_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.creditWallet_update);
  console.log(data.secondDegreeUnlock_insert);
  console.log(data.creditLedger_insert);
});
```

## AdminUpdatePricingConfig
You can execute the `AdminUpdatePricingConfig` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect/index.d.ts](./index.d.ts):
```typescript
adminUpdatePricingConfig(vars: AdminUpdatePricingConfigVariables): MutationPromise<AdminUpdatePricingConfigData, AdminUpdatePricingConfigVariables>;

interface AdminUpdatePricingConfigRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminUpdatePricingConfigVariables): MutationRef<AdminUpdatePricingConfigData, AdminUpdatePricingConfigVariables>;
}
export const adminUpdatePricingConfigRef: AdminUpdatePricingConfigRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
adminUpdatePricingConfig(dc: DataConnect, vars: AdminUpdatePricingConfigVariables): MutationPromise<AdminUpdatePricingConfigData, AdminUpdatePricingConfigVariables>;

interface AdminUpdatePricingConfigRef {
  ...
  (dc: DataConnect, vars: AdminUpdatePricingConfigVariables): MutationRef<AdminUpdatePricingConfigData, AdminUpdatePricingConfigVariables>;
}
export const adminUpdatePricingConfigRef: AdminUpdatePricingConfigRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the adminUpdatePricingConfigRef:
```typescript
const name = adminUpdatePricingConfigRef.operationName;
console.log(name);
```

### Variables
The `AdminUpdatePricingConfig` mutation requires an argument of type `AdminUpdatePricingConfigVariables`, which is defined in [dataconnect/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface AdminUpdatePricingConfigVariables {
  requestCreditCost: number;
  updatedByUid: string;
}
```
### Return Type
Recall that executing the `AdminUpdatePricingConfig` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `AdminUpdatePricingConfigData`, which is defined in [dataconnect/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface AdminUpdatePricingConfigData {
  appPricingConfig_upsert: AppPricingConfig_Key;
}
```
### Using `AdminUpdatePricingConfig`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, adminUpdatePricingConfig, AdminUpdatePricingConfigVariables } from '@tagme/dataconnect';

// The `AdminUpdatePricingConfig` mutation requires an argument of type `AdminUpdatePricingConfigVariables`:
const adminUpdatePricingConfigVars: AdminUpdatePricingConfigVariables = {
  requestCreditCost: ..., 
  updatedByUid: ..., 
};

// Call the `adminUpdatePricingConfig()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await adminUpdatePricingConfig(adminUpdatePricingConfigVars);
// Variables can be defined inline as well.
const { data } = await adminUpdatePricingConfig({ requestCreditCost: ..., updatedByUid: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await adminUpdatePricingConfig(dataConnect, adminUpdatePricingConfigVars);

console.log(data.appPricingConfig_upsert);

// Or, you can use the `Promise` API.
adminUpdatePricingConfig(adminUpdatePricingConfigVars).then((response) => {
  const data = response.data;
  console.log(data.appPricingConfig_upsert);
});
```

### Using `AdminUpdatePricingConfig`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, adminUpdatePricingConfigRef, AdminUpdatePricingConfigVariables } from '@tagme/dataconnect';

// The `AdminUpdatePricingConfig` mutation requires an argument of type `AdminUpdatePricingConfigVariables`:
const adminUpdatePricingConfigVars: AdminUpdatePricingConfigVariables = {
  requestCreditCost: ..., 
  updatedByUid: ..., 
};

// Call the `adminUpdatePricingConfigRef()` function to get a reference to the mutation.
const ref = adminUpdatePricingConfigRef(adminUpdatePricingConfigVars);
// Variables can be defined inline as well.
const ref = adminUpdatePricingConfigRef({ requestCreditCost: ..., updatedByUid: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = adminUpdatePricingConfigRef(dataConnect, adminUpdatePricingConfigVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.appPricingConfig_upsert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.appPricingConfig_upsert);
});
```

## AdminUpsertContactRequest
You can execute the `AdminUpsertContactRequest` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect/index.d.ts](./index.d.ts):
```typescript
adminUpsertContactRequest(vars: AdminUpsertContactRequestVariables): MutationPromise<AdminUpsertContactRequestData, AdminUpsertContactRequestVariables>;

interface AdminUpsertContactRequestRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminUpsertContactRequestVariables): MutationRef<AdminUpsertContactRequestData, AdminUpsertContactRequestVariables>;
}
export const adminUpsertContactRequestRef: AdminUpsertContactRequestRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
adminUpsertContactRequest(dc: DataConnect, vars: AdminUpsertContactRequestVariables): MutationPromise<AdminUpsertContactRequestData, AdminUpsertContactRequestVariables>;

interface AdminUpsertContactRequestRef {
  ...
  (dc: DataConnect, vars: AdminUpsertContactRequestVariables): MutationRef<AdminUpsertContactRequestData, AdminUpsertContactRequestVariables>;
}
export const adminUpsertContactRequestRef: AdminUpsertContactRequestRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the adminUpsertContactRequestRef:
```typescript
const name = adminUpsertContactRequestRef.operationName;
console.log(name);
```

### Variables
The `AdminUpsertContactRequest` mutation requires an argument of type `AdminUpsertContactRequestVariables`, which is defined in [dataconnect/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface AdminUpsertContactRequestVariables {
  requesterUid: string;
  targetUid: string;
  bridgeUid: string;
  requesterCardId?: UUIDString | null;
  targetCardId: UUIDString;
  status: ContactRequestStatus;
  creditsCharged: number;
  message?: string | null;
}
```
### Return Type
Recall that executing the `AdminUpsertContactRequest` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `AdminUpsertContactRequestData`, which is defined in [dataconnect/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface AdminUpsertContactRequestData {
  contactRequest_upsert: ContactRequest_Key;
}
```
### Using `AdminUpsertContactRequest`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, adminUpsertContactRequest, AdminUpsertContactRequestVariables } from '@tagme/dataconnect';

// The `AdminUpsertContactRequest` mutation requires an argument of type `AdminUpsertContactRequestVariables`:
const adminUpsertContactRequestVars: AdminUpsertContactRequestVariables = {
  requesterUid: ..., 
  targetUid: ..., 
  bridgeUid: ..., 
  requesterCardId: ..., // optional
  targetCardId: ..., 
  status: ..., 
  creditsCharged: ..., 
  message: ..., // optional
};

// Call the `adminUpsertContactRequest()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await adminUpsertContactRequest(adminUpsertContactRequestVars);
// Variables can be defined inline as well.
const { data } = await adminUpsertContactRequest({ requesterUid: ..., targetUid: ..., bridgeUid: ..., requesterCardId: ..., targetCardId: ..., status: ..., creditsCharged: ..., message: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await adminUpsertContactRequest(dataConnect, adminUpsertContactRequestVars);

console.log(data.contactRequest_upsert);

// Or, you can use the `Promise` API.
adminUpsertContactRequest(adminUpsertContactRequestVars).then((response) => {
  const data = response.data;
  console.log(data.contactRequest_upsert);
});
```

### Using `AdminUpsertContactRequest`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, adminUpsertContactRequestRef, AdminUpsertContactRequestVariables } from '@tagme/dataconnect';

// The `AdminUpsertContactRequest` mutation requires an argument of type `AdminUpsertContactRequestVariables`:
const adminUpsertContactRequestVars: AdminUpsertContactRequestVariables = {
  requesterUid: ..., 
  targetUid: ..., 
  bridgeUid: ..., 
  requesterCardId: ..., // optional
  targetCardId: ..., 
  status: ..., 
  creditsCharged: ..., 
  message: ..., // optional
};

// Call the `adminUpsertContactRequestRef()` function to get a reference to the mutation.
const ref = adminUpsertContactRequestRef(adminUpsertContactRequestVars);
// Variables can be defined inline as well.
const ref = adminUpsertContactRequestRef({ requesterUid: ..., targetUid: ..., bridgeUid: ..., requesterCardId: ..., targetCardId: ..., status: ..., creditsCharged: ..., message: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = adminUpsertContactRequestRef(dataConnect, adminUpsertContactRequestVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.contactRequest_upsert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.contactRequest_upsert);
});
```

