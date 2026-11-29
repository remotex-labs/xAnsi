/**
 * Type-only imports erased during TypeScript compilation.
 */

import type { NavItemType, SidebarItemType } from '@viteplus/versions';

/**
 * Imports
 */

import { defineVersionedConfig } from '@viteplus/versions';

/**
 * The top bar of the v1 lines, which all carry the same three components.
 */

const versionOneNav: Array<NavItemType> = [
    { text: 'Home', link: '/' },
    { text: 'Guide', link: '/guide' },
    {
        text: 'Components',
        items: [
            { text: 'ANSI', link: '/guide/ansi' },
            { text: 'xTerm', link: '/guide/xterm' },
            { text: 'Shadow', link: '/guide/shadow' }
        ]
    },
    { component: 'VersionSwitcher' }
];

/**
 * The sidebar of the v1 lines.
 *
 * @remarks
 * A version key does not inherit from `root`, and a missing key falls back to it,
 * so every archived v1 line names this tree rather than showing the v2 pages.
 */

const versionOneSidebar: Array<SidebarItemType> = [
    { text: 'Getting Started', link: '/guide' },
    { text: 'Release Notes', link: '/release' },
    {
        text: 'Components',
        collapsed: false,
        items: [
            { text: 'ANSI', link: '/guide/ansi' },
            { text: 'xTerm', link: '/guide/xterm' },
            { text: 'Shadow', link: '/guide/shadow' }
        ]
    }
];

/**
 * Doc config
 */

export default defineVersionedConfig({
    title: 'xAnsi',
    base: '/xAnsi/',
    description: 'Terminal styling and a fast, diffing TUI layer for Node.js',
    head: [
        [ 'link', { rel: 'icon', type: 'image/png', href: '/xAnsi/logo.png' }],
        [ 'meta', { name: 'theme-color', content: '#ff7e17' }],
        [ 'script', { async: '', src: 'https://www.googletagmanager.com/gtag/js?id=G-ZL5X4BWS6C' }],
        [
            'script', {},
            'window.dataLayer = window.dataLayer || [];function gtag(){ dataLayer.push(arguments); }gtag(\'js\', new Date());gtag(\'config\', \'G-ZL5X4BWS6C\');'
        ]
    ],
    versionsConfig: {
        current: 'v2.0.x',
        versionSwitcher: false
    },
    themeConfig: {
        logo: '/logo.png',

        search: {
            provider: 'local'
        },

        nav: {
            root: [
                { text: 'Home', link: '/' },
                { text: 'Guide', link: '/guide' },
                {
                    text: 'Styling',
                    items: [
                        { text: 'xTerm', link: '/guide/xterm' },
                        { text: 'Text', link: '/guide/text' }
                    ]
                },
                {
                    text: 'Terminal',
                    items: [
                        { text: 'Control', link: '/guide/control' },
                        { text: 'Queries', link: '/guide/queries' },
                        { text: 'Escape Sequences', link: '/guide/escape' }
                    ]
                },
                {
                    text: 'Screen',
                    items: [
                        { text: 'Screen', link: '/guide/screen' },
                        { text: 'Layout', link: '/guide/layout' },
                        { text: 'Widgets', link: '/guide/widgets' },
                        { text: 'Events', link: '/guide/events' }
                    ]
                },
                {
                    text: 'Recipes',
                    items: [
                        { text: 'Live Test Runner', link: '/guide/test-runner' },
                        { text: 'Inline Progress Bars', link: '/guide/progress' },
                        { text: 'Package Picker', link: '/guide/package-picker' },
                        { text: 'Release Dashboard', link: '/guide/release-dashboard' }
                    ]
                },
                { component: 'VersionSwitcher' }
            ],
            'v1.3.x': versionOneNav,
            'v1.2.x': versionOneNav,
            'v1.1.x': versionOneNav
        },

        sidebar: {
            root: [
                { text: 'Getting Started', link: '/guide' },
                { text: 'Release Notes', link: '/release' },
                {
                    text: 'Styling',
                    collapsed: false,
                    items: [
                        { text: 'xTerm', link: '/guide/xterm' },
                        { text: 'Text', link: '/guide/text' }
                    ]
                },
                {
                    text: 'Terminal',
                    collapsed: false,
                    items: [
                        { text: 'Control', link: '/guide/control' },
                        { text: 'Queries', link: '/guide/queries' },
                        { text: 'Escape Sequences', link: '/guide/escape' }
                    ]
                },
                {
                    text: 'Screen',
                    collapsed: false,
                    items: [
                        { text: 'Screen', link: '/guide/screen' },
                        { text: 'Layout', link: '/guide/layout' },
                        { text: 'Widgets', link: '/guide/widgets' },
                        { text: 'Events', link: '/guide/events' }
                    ]
                },
                {
                    text: 'Recipes',
                    collapsed: false,
                    items: [
                        { text: 'Live Test Runner', link: '/guide/test-runner' },
                        { text: 'Inline Progress Bars', link: '/guide/progress' },
                        { text: 'Package Picker', link: '/guide/package-picker' },
                        { text: 'Release Dashboard', link: '/guide/release-dashboard' }
                    ]
                }
            ],
            'v1.3.x': versionOneSidebar,
            'v1.2.x': versionOneSidebar,
            'v1.1.x': versionOneSidebar
        },

        socialLinks: [
            { icon: 'github', link: 'https://github.com/remotex-labs/xAnsi' },
            { icon: 'npm', link: 'https://www.npmjs.com/package/@remotex-labs/xansi' }
        ],

        docFooter: {
            prev: true,
            next: true
        },
        footer: {
            message: 'Released under the Mozilla Public License 2.0',
            copyright: `Copyright © ${ new Date().getFullYear() } @remotex-labs/xansi Contributors`
        }
    }
});
