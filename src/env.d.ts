/// <reference types="astro/client" />

declare namespace App {
  interface Locals {
    /** Image counter on the page — for alt by the pattern "{Page title} - N" */
    imageIndex?: number;
    /** Page title for the default alt */
    pageTitle?: string;
  }
}
