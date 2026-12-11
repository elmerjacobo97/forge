"use client";

import { createBrowserClient } from "@supabase/ssr";

import { supabaseEnv } from "./config";

const { url, key } = supabaseEnv();

export const supabase = createBrowserClient(url, key);
