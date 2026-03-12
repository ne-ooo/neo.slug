import { describe, it, expect } from 'vitest'
import { slug } from '../../src/core/slug.js'

describe('Real-world use cases', () => {
  describe('blog post titles', () => {
    it('should slugify common blog titles', () => {
      expect(slug('10 Ways to Improve Your JavaScript Skills'))
        .toBe('10-ways-to-improve-your-javascript-skills')

      expect(slug('How to Build a REST API with Node.js'))
        .toBe('how-to-build-a-rest-api-with-node-js')

      expect(slug('The Ultimate Guide to React Hooks'))
        .toBe('the-ultimate-guide-to-react-hooks')
    })

    it('should handle titles with special characters', () => {
      expect(slug('Why You Should Use TypeScript (And Why You Shouldn\'t)'))
        .toBe('why-you-should-use-typescript-and-why-you-shouldnt')

      expect(slug('React vs Vue vs Angular: Which One to Choose?'))
        .toBe('react-vs-vue-vs-angular-which-one-to-choose')
    })

    it('should handle titles with numbers', () => {
      expect(slug('Top 5 JavaScript Frameworks in 2024'))
        .toBe('top-5-javascript-frameworks-in-2024')

      expect(slug('ES6, ES7, ES8... What\'s Next?'))
        .toBe('es-6-es-7-es-8-whats-next')
    })
  })

  describe('product names', () => {
    it('should slugify product names', () => {
      expect(slug('MacBook Pro 14" (2024)'))
        .toBe('macbook-pro-14-2024')

      expect(slug('iPhone 15 Pro Max - 256GB'))
        .toBe('iphone-15-pro-max-256-gb')

      expect(slug('Samsung Galaxy S24 Ultra 5G'))
        .toBe('samsung-galaxy-s-24-ultra-5-g')
    })

    it('should handle product names with special chars', () => {
      expect(slug('Dell XPS 13" (2024) - Silver'))
        .toBe('dell-xps-13-2024-silver')

      expect(slug('Sony WH-1000XM5 Wireless Headphones'))
        .toBe('sony-wh-1000-xm-5-wireless-headphones')
    })

    it('should handle measurements and units', () => {
      expect(slug('32" LED Monitor - 4K UHD'))
        .toBe('32-led-monitor-4-k-uhd')

      expect(slug('500GB SSD - 2.5"'))
        .toBe('500-gb-ssd-2-5')
    })
  })

  describe('user names', () => {
    it('should slugify user names', () => {
      expect(slug('John Smith')).toBe('john-smith')
      expect(slug('Mary Jane Watson')).toBe('mary-jane-watson')
      expect(slug('José García')).toBe('jose-garcia')
    })

    it('should handle names with apostrophes', () => {
      expect(slug('John O\'Brien')).toBe('john-obrien')
      expect(slug('Mary O\'Connor')).toBe('mary-oconnor')
    })

    it('should handle international names', () => {
      expect(slug('María José')).toBe('maria-jose')
      expect(slug('François Müller')).toBe('francois-muller')
      expect(slug('Søren Kierkegaard')).toBe('soren-kierkegaard')
    })

    it('should handle names with special characters', () => {
      expect(slug('Jean-Paul Sartre')).toBe('jean-paul-sartre')
      expect(slug('Mary-Kate Olsen')).toBe('mary-kate-olsen')
    })
  })

  describe('URLs and paths', () => {
    it('should slugify URL-like strings', () => {
      expect(slug('https://example.com/path'))
        .toBe('https-example-com-path')

      expect(slug('www.example.com'))
        .toBe('www-example-com')
    })

    it('should handle file paths', () => {
      expect(slug('/usr/local/bin'))
        .toBe('usr-local-bin')

      expect(slug('C:\\Program Files\\App'))
        .toBe('c-program-files-app')
    })
  })

  describe('addresses', () => {
    it('should slugify street addresses', () => {
      expect(slug('123 Main Street'))
        .toBe('123-main-street')

      expect(slug('456 Elm Ave, Apt #5'))
        .toBe('456-elm-ave-apt-hash-5')

      expect(slug('789 Oak Blvd., Suite 100'))
        .toBe('789-oak-blvd-suite-100')
    })

    it('should handle international addresses', () => {
      expect(slug('Champs-Élysées'))
        .toBe('champs-elysees')

      expect(slug('Königsallee'))
        .toBe('konigsallee')
    })
  })

  describe('company/brand names', () => {
    it('should slugify company names', () => {
      expect(slug('Acme Corp.')).toBe('acme-corp')
      expect(slug('Smith & Sons, LLC')).toBe('smith-and-sons-llc')
      expect(slug('ABC Company™')).toBe('abc-company-tm')
    })

    it('should handle brand names with special chars', () => {
      expect(slug('AT&T')).toBe('at-and-t')
      expect(slug('L\'Oréal')).toBe('loreal')
      expect(slug('Marks & Spencer')).toBe('marks-and-spencer')
    })
  })

  describe('social media handles', () => {
    it('should slugify social handles', () => {
      expect(slug('@username')).toBe('at-username')
      expect(slug('#hashtag')).toBe('hash-hashtag')
    })

    it('should preserve underscores if specified', () => {
      expect(slug('user_name_123', { preserve: ['_'] }))
        .toBe('user_name_123')
    })
  })

  describe('SEO-friendly URLs', () => {
    it('should create SEO-friendly slugs', () => {
      expect(slug('Best Coffee Shops in New York City 2024'))
        .toBe('best-coffee-shops-in-new-york-city-2024')

      expect(slug('How to Make Money Online: A Complete Guide'))
        .toBe('how-to-make-money-online-a-complete-guide')

      expect(slug('Top 10 Travel Destinations for Summer'))
        .toBe('top-10-travel-destinations-for-summer')
    })

    it('should handle common SEO patterns', () => {
      expect(slug('Why You Need SEO for Your Website'))
        .toBe('why-you-need-seo-for-your-website')

      expect(slug('The #1 Marketing Strategy for 2024'))
        .toBe('the-hash-1-marketing-strategy-for-2024')
    })
  })

  describe('multilingual content', () => {
    it('should handle German text', () => {
      expect(slug('Über uns')).toBe('uber-uns')
      expect(slug('München')).toBe('munchen')
      expect(slug('Grüße aus Deutschland')).toBe('grusse-aus-deutschland')
    })

    it('should handle French text', () => {
      expect(slug('Café parisien')).toBe('cafe-parisien')
      expect(slug('Château de Versailles')).toBe('chateau-de-versailles')
      expect(slug('À propos')).toBe('a-propos')
    })

    it('should handle Spanish text', () => {
      expect(slug('Año nuevo')).toBe('ano-nuevo')
      expect(slug('Niño pequeño')).toBe('nino-pequeno')
      expect(slug('Acción')).toBe('accion')
    })

    it('should handle Nordic text', () => {
      expect(slug('Ålesund')).toBe('aalesund')
      expect(slug('Malmö')).toBe('malmo')
      expect(slug('København')).toBe('kobenhavn')
    })

    it('should handle Polish text', () => {
      expect(slug('Łódź')).toBe('lodz')
      expect(slug('Kraków')).toBe('krakow')
    })
  })

  describe('version numbers and codes', () => {
    it('should handle version numbers', () => {
      expect(slug('Version 1.2.3')).toBe('version-1-2-3')
      expect(slug('v2.0.0-beta.1')).toBe('v-2-0-0-beta-1')
    })

    it('should handle product codes', () => {
      expect(slug('SKU-12345')).toBe('sku-12345')
      expect(slug('PROD_CODE_ABC123')).toBe('prod-code-abc-123')
    })
  })
})
