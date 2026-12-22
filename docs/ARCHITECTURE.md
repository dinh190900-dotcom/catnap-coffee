# Architecture

[All documents](README.md)

## The system

![The system](diagrams/system.svg)

A visitor gets a page with the saved content already inside. The owner signs in to change anything, and the server checks every save before it is written.

## The screens

![The screens](diagrams/screens.svg)

## What is stored

![What is stored](diagrams/data.svg)

## Review: what holds and what does not

One Node.js program, one JSON file, one folder of pictures. That is enough for one owner on one machine.

| Found | Result | What it means |
|---|---|---|
| Speed of the home page, 10 at a time, on this test machine | 587 requests a second, slowest 1% took 36 ms | Speed is not the problem |
| Orders and members | Kept only in the visitor's browser | **The shop never hears about an order.** One use for each voucher can be avoided by clearing the browser |
| Storage | Files beside the program | A free host that wipes its disk loses every edit and picture |
| Restart | Everyone is signed out | Sessions and the login limit live in memory |
| Copies | Only the last version, on the same disk | One broken disk loses both |
| History | None | Nobody can see who changed a price, or go back two steps |
| Page size | 324 KB with its styles and script, sent uncompressed | 51 KB with gzip. A proxy or host can do this |
| Running it | No health address, no automatic checks on GitHub | A host cannot tell if it is well, and a bad version can go out |

Already good: checks on every save, pictures checked by their content, a cookie scripts cannot read, a login limit, no packages to keep up to date.

The [database](DATABASE.md) and the [deployment plan](DEPLOYMENT.md) answer these points.
