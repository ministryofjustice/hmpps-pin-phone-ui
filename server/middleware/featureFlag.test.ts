import { NextFunction, Request, Response } from 'express'
import fliptClient from '../data/fliptClient'
import requireFeatureFlag from './featureFlag'

jest.mock('../data/fliptClient')

describe('requireFeatureFlag', () => {
  let req: Request
  let res: Response
  let next: jest.MockedFunction<NextFunction>

  const mockIsEnabled = jest.fn()
  const mockFliptClient = jest.mocked(fliptClient)

  beforeEach(() => {
    jest.clearAllMocks()

    mockFliptClient.mockResolvedValue({
      isEnabled: mockIsEnabled,
    })

    req = {
      user: {
        username: 'test-user',
      },
    } as Request

    res = {
      redirect: jest.fn(),
    } as unknown as Response

    next = jest.fn()
  })

  it('should call next when feature flag is enabled', async () => {
    mockIsEnabled.mockResolvedValue(true)

    await requireFeatureFlag('view-call-history')(req, res, next)

    expect(mockIsEnabled).toHaveBeenCalledWith('view-call-history', 'test-user', {}, false)

    expect(next).toHaveBeenCalledWith()
    expect(res.redirect).not.toHaveBeenCalled()
  })

  it('should redirect when feature flag is disabled', async () => {
    mockIsEnabled.mockResolvedValue(false)

    await requireFeatureFlag('view-call-history')(req, res, next)

    expect(res.redirect).toHaveBeenCalledWith('/pin-phone')
    expect(next).not.toHaveBeenCalled()
  })

  it('should pass errors to next when Flipt fails', async () => {
    const error = new Error('Flipt unavailable')

    mockIsEnabled.mockRejectedValue(error)

    await requireFeatureFlag('view-call-history')(req, res, next)

    expect(next).toHaveBeenCalledWith(error)
    expect(res.redirect).not.toHaveBeenCalled()
  })

  it('should use anonymous when username is missing', async () => {
    req = {} as Request

    mockIsEnabled.mockResolvedValue(true)

    await requireFeatureFlag('view-call-history')(req, res, next)

    expect(mockIsEnabled).toHaveBeenCalledWith('view-call-history', 'anonymous', {}, false)

    expect(next).toHaveBeenCalledWith()
  })

  it('should pass client initialization errors to next', async () => {
    const error = new Error('Failed to initialize Flipt')

    mockFliptClient.mockRejectedValue(error)

    await requireFeatureFlag('view-call-history')(req, res, next)

    expect(next).toHaveBeenCalledWith(error)
    expect(mockIsEnabled).not.toHaveBeenCalled()
  })
})
