import express from 'express'
import request from 'supertest'
import setUpWebSecurity from './setUpWebSecurity'

describe('setUpWebSecurity', () => {
  const app = express()

  app.use(setUpWebSecurity())

  it('should return the Permissions-Policy header', async () => {
    const response = await request(app).get('/')

    expect(response.headers['permissions-policy']).toBe(
      [
        'accelerometer=()',
        'camera=()',
        'geolocation=()',
        'gyroscope=()',
        'magnetometer=()',
        'microphone=()',
        'payment=()',
        'usb=()',
        'fullscreen=(self)',
      ].join(', '),
    )
  })
})
