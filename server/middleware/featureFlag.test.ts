import { NextFunction, Request, Response } from 'express'
import fliptClient from '../data/fliptClient'
import requireFeatureFlag from './featureFlag'

jest.mock('../data/fliptClient')

describe('requireFeatureFlag', () => {
  let req: Request
  let res: Response
  let next: jest.MockedFunction<NextFunction>

  const mockEvaluateBoolean = jest.fn()
  const mockFliptClient = jest.mocked(fliptClient)

  beforeEach(() => {
    jest.clearAllMocks()

    mockEvaluateBoolean.mockReset()
    mockEvaluateBoolean.mockReturnValue({
      enabled: true,
    })

    mockFliptClient.mockResolvedValue({
      evaluateBoolean: mockEvaluateBoolean,
    } as unknown as Awaited<ReturnType<typeof fliptClient>>)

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
    mockEvaluateBoolean.mockReturnValue({
      enabled: true,
    })

    await requireFeatureFlag('view-call-history')(req, res, next)

    expect(mockFliptClient).toHaveBeenCalledTimes(1)

    expect(mockEvaluateBoolean).toHaveBeenCalledWith('view-call-history', 'test-user', {})

    expect(next).toHaveBeenCalledWith()
    expect(res.redirect).not.toHaveBeenCalled()
  })

  it('should redirect when feature flag is disabled', async () => {
    mockEvaluateBoolean.mockReturnValue({
      enabled: false,
    })

    await requireFeatureFlag('view-call-history')(req, res, next)

    expect(mockEvaluateBoolean).toHaveBeenCalledWith('view-call-history', 'test-user', {})

    expect(res.redirect).toHaveBeenCalledWith('/pin-phone')
    expect(next).not.toHaveBeenCalled()
  })

  it('should pass errors to next when Flipt evaluation fails', async () => {
    const error = new Error('Flipt unavailable')

    mockEvaluateBoolean.mockImplementation(() => {
      throw error
    })

    await requireFeatureFlag('view-call-history')(req, res, next)

    expect(next).toHaveBeenCalledWith(error)
    expect(res.redirect).not.toHaveBeenCalled()
  })

  it('should use anonymous when username is missing', async () => {
    req = {} as Request

    await requireFeatureFlag('view-call-history')(req, res, next)

    expect(mockEvaluateBoolean).toHaveBeenCalledWith('view-call-history', 'anonymous', {})

    expect(next).toHaveBeenCalledWith()
    expect(res.redirect).not.toHaveBeenCalled()
  })

  it('should pass client initialization errors to next', async () => {
    const error = new Error('Failed to initialize Flipt')

    mockFliptClient.mockRejectedValue(error)

    await requireFeatureFlag('view-call-history')(req, res, next)

    expect(next).toHaveBeenCalledWith(error)
    expect(mockEvaluateBoolean).not.toHaveBeenCalled()
    expect(res.redirect).not.toHaveBeenCalled()
  })

  it('should evaluate the specified feature flag', async () => {
    await requireFeatureFlag('another-feature')(req, res, next)

    expect(mockEvaluateBoolean).toHaveBeenCalledWith('another-feature', 'test-user', {})

    expect(next).toHaveBeenCalledWith()
  })
})
