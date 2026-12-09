# CollabDesk

A marketplace where founders (**Brands**) find, price and book Instagram **Creators** for paid collaborations, with payment held in escrow.

## Language

**Brand**:
The founder-side account that searches for and books **Creators**. A founder may own several Brands.
_Avoid_: Advertiser, client, merchant

**Creator**:
An Instagram account that can be booked for paid content, whether or not its owner has joined.
_Avoid_: Influencer, talent, partner

**Unclaimed Creator**:
A **Creator** known only from public data. Shown with estimated prices and a masked identity, and cannot be booked.
_Avoid_: Scraped creator, ghost profile

**Claimed Creator**:
A **Creator** whose owner has logged in with Instagram and taken over the profile. Can set rates and be booked.
_Avoid_: Registered creator

**Verified Creator**:
A **Claimed Creator** whose metrics come from the Instagram Graph API, not public scraping.
_Avoid_: Authenticated creator

**Brief**:
The offer a **Brand** sends a **Creator**: deliverable, dates, usage rights, disclosure and budget.
_Avoid_: Request, proposal

**Deal**:
A **Brief** moving through negotiation, payment, posting and release.
_Avoid_: Booking, order, campaign

**Escrow**:
Funds captured from the **Brand** at funding and held until the post is approved or auto-released.
_Avoid_: Hold, deposit

**Masked Identity**:
Hiding a **Creator**'s handle, profile link and contact details from a **Brand** until the **Deal** is funded.
_Avoid_: Anonymous mode, blinding

**Pair**:
One **Brand** and one **Creator** considered together, used for the repeat-booking fee schedule.
_Avoid_: Relationship, connection

**Leakage**:
A **Pair** transacting outside the platform after being introduced by it.
_Avoid_: Circumvention (reserved for the contract clause), bypass

**Fit Score**:
A 0–100 rating of how well a **Creator** suits a **Brand**'s product, with human-readable reasons.
_Avoid_: Match score, rank

**Discovery Run**:
One background search that turns a product description into a ranked list of **Creators**.
_Avoid_: Search job, scan

**Market**:
A country enabled for deals once its rules are verified.
_Avoid_: Region, territory
