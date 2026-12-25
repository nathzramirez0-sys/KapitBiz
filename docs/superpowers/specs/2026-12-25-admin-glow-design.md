# Admin redesign ("Glow")

Approved by the owner on 25 December 2026 from three pictures (Glow, Light, Dark).

**Why.** The admin works but looks older than the public site, and on a phone it is hard to use: the
Edit and Renew buttons are off the screen, the filters fill the first screen, Categories (75 boxes) and
Packages (36) are always open for editing, adding a business is one form about 7 phone screens long, and
the dashboard shows numbers but not what to do.

**What it looks like.** The public site's fonts, logo, teal and mango. Dark menu and page top with a teal
glow; everything you read or type in is on white panels.

- Computer: menu at the side. Phone: menu at the bottom (Home, Listings, Add, Expiring, More).
- Dashboard: four numbers, a To do list with Reminder and Renew, all listings by status, what ends next.
- Listings: search and status buttons first, other filters behind Filters; cards on a phone.
- Add / Edit: sections that open one by one and say what is filled in; Save is always in view; a mistake
  opens its section.
- Categories and Packages: short lists; Edit opens one.

**Must not change.** The database, what is saved and how, payments, and the safety checks: consent before
a listing goes live, province and Featured reminders, first payment counted from today, typing DELETE.
No inline styles and no new HTML sinks (the site's security rules), no new downloads from other sites.

**Approaches.** (1) New colours only: quick, but the phone problems stay. (2) New frame and rebuilt
screens on the same code for reading and saving: chosen. (3) A ready-made admin tool: would replace the
parts that work and add a second system to look after.

**Left to the builder.** Spacing, exact sizes, wording of small labels.
