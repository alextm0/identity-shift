import { z } from 'zod';

// Zod tries `new Function` to see whether it may compile its checks. The security
// policy forbids that, and every try is reported as a violation, so tell it not to.
// This file runs before any page code, so before any schema is built. It needs one
// copy of zod in the app, which the `overrides` entry in package.json sees to.
z.config({ jitless: true });
