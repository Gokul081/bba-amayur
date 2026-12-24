import { describe, expect, it } from 'vitest'
import siteCss from '../../styles/site.css?raw'
import adminCss from '../../admin/admin.css?raw'

describe('uploaded image display policy', () => {
  it('keeps portrait, landscape, and square public images contained on desktop and mobile', () => {
    const publicImageSlots = [
      '.player-card-media > img',
      '.achievement-media > img',
      '.tournament-poster > img',
      '.profile-photo > img',
      '.hero-photo',
    ]

    for (const selector of publicImageSlots) {
      const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      expect(siteCss).toMatch(new RegExp(`${escapedSelector}\\s*\\{[^}]*object-fit:\\s*contain`))
    }

    expect(siteCss).toMatch(/@media \(max-width: 760px\)[\s\S]*?\.hero-photo\s*\{[^}]*object-fit:\s*contain/)
    expect(siteCss).not.toMatch(/object-fit\s*:\s*cover/)
  })

  it('keeps custom admin thumbnails, details, and upload previews fully visible', () => {
    expect(adminCss).toMatch(/\.admin-person-cell img[^}]*object-fit:\s*contain/)
    expect(adminCss).toMatch(/\.admin-image-preview img[^}]*object-fit:\s*contain/)
    expect(adminCss).toMatch(/\.admin-hero-image-preview img[^}]*object-fit:\s*contain/)
    expect(adminCss).toMatch(/\.player-details-top>img[^}]*object-fit:\s*contain/)
    expect(adminCss).not.toMatch(/object-fit\s*:\s*cover/)
  })
})
