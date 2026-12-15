import { NextFunction, Request, Response } from 'express'
import createFliptClient from '../data/fliptClient'
import requireFeatureFlag from './featureFlag'

jest.mock('../data/fliptClient')

describe('requireFeatureFlag', () => {
  let req: Request
  let res: Response
  let next: jest.MockedFunction<NextFunction>

  const mockEvaluateBoolean = jest.fn()
  const mockCreateFliptClient = jest.mocked(createFliptClient)

  beforeEach(() => {
    jest.clearAllMocks()

    mockEvaluateBoolean.mockReset()
    mockEvaluateBoolean.mockReturnValue({
      enabled: true,
    })

    mockCreateFliptClient.mockResolvedValue({
      evaluateBoolean: mockEvaluateBoolean,
    } as unknown as Awaited<ReturnType<typeof createFliptClient>>)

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
    await requireFeatureFlag('view-call-history')(req, res, next)

    expect(mockCreateFliptClient).toHaveBeenCalledTimes(1)

    expect(mockEvaluateBoolean).toHaveBeenCalledWith({
      flagKey: 'view-call-history',
      entityId: 'test-user',
      context: {},
    })

    expect(next).toHaveBeenCalledWith()
    expect(res.redirect).not.toHaveBeenCalled()
  })

  it('should redirect to /pin-phone when feature flag is disabled', async () => {
    mockEvaluateBoolean.mockReturnValue({
      enabled: false,
    })

    await requireFeatureFlag('view-call-history')(req, res, next)

    expect(mockEvaluateBoolean).toHaveBeenCalledWith({
      flagKey: 'view-call-history',
      entityId: 'test-user',
      context: {},
    })

    expect(res.redirect).toHaveBeenCalledWith('/pin-phone')
    expect(next).not.toHaveBeenCalled()
  })

  it('should use anonymous when username is missing', async () => {
    req = {} as Request

    await requireFeatureFlag('view-call-history')(req, res, next)

    expect(mockEvaluateBoolean).toHaveBeenCalledWith({
      flagKey: 'view-call-history',
      entityId: 'anonymous',
      context: {},
    })

    expect(next).toHaveBeenCalledWith()
    expect(res.redirect).not.toHaveBeenCalled()
  })

  it('should evaluate the specified feature flag', async () => {
    await requireFeatureFlag('another-feature')(req, res, next)

    expect(mockEvaluateBoolean).toHaveBeenCalledWith({
      flagKey: 'another-feature',
      entityId: 'test-user',
      context: {},
    })

    expect(next).toHaveBeenCalledWith()
  })

  it('should pass Flipt evaluation errors to next', async () => {
    const error = new Error('Flipt evaluation failed')

    mockEvaluateBoolean.mockImplementation(() => {
      throw error
    })

    await requireFeatureFlag('view-call-history')(req, res, next)

    expect(mockEvaluateBoolean).toHaveBeenCalledWith({
      flagKey: 'view-call-history',
      entityId: 'test-user',
      context: {},
    })

    expect(next).toHaveBeenCalledWith(error)
    expect(res.redirect).not.toHaveBeenCalled()
  })

  it('should pass Flipt client initialization errors to next', async () => {
    const error = new Error('Failed to initialize Flipt')

    mockCreateFliptClient.mockRejectedValue(error)

    await requireFeatureFlag('view-call-history')(req, res, next)

    expect(mockCreateFliptClient).toHaveBeenCalledTimes(1)
    expect(mockEvaluateBoolean).not.toHaveBeenCalled()

    expect(next).toHaveBeenCalledWith(error)
    expect(res.redirect).not.toHaveBeenCalled()
  })

  it('should redirect when feature flag evaluation returns false', async () => {
    mockEvaluateBoolean.mockReturnValue({
      enabled: false,
    })

    await requireFeatureFlag('view-call-history')(req, res, next)

    expect(res.redirect).toHaveBeenCalledTimes(1)
    expect(res.redirect).toHaveBeenCalledWith('/pin-phone')
    expect(next).not.toHaveBeenCalled()
  })

  it('should redirect when evaluation returns no enabled value', async () => {
    mockEvaluateBoolean.mockReturnValue({})

    await requireFeatureFlag('view-call-history')(req, res, next)

    expect(res.redirect).toHaveBeenCalledWith('/pin-phone')
    expect(next).not.toHaveBeenCalled()
  })
})
