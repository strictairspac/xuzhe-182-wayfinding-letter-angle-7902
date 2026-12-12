import { register } from 'node:module'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

register(pathToFileURL(resolve('./tests/helpers/ts-loader.mjs')))
